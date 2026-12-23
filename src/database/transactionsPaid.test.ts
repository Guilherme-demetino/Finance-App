import { createSqlJsDatabase } from "../test/sqliteFake";
import { addMonthsToDateString, formatDateToString } from "../utils/dates";

// Banco de verdade em memória no lugar do expo-sqlite.
const mockState: { db: unknown } = { db: null };
jest.mock("expo-sqlite", () => ({ openDatabaseSync: () => mockState.db }));

type Db = Awaited<ReturnType<typeof createSqlJsDatabase>>;

/** Abre o app em cima do banco: as migrações rodam, como numa atualização. */
async function open(db: Db) {
  jest.resetModules();
  mockState.db = db;
  await jest.requireActual<typeof import("./sqlite")>("./sqlite").initDatabase();
  return jest.requireActual<typeof import("./transactions")>("./transactions");
}

const dayFromNow = (days: number) => {
  const now = new Date();
  return formatDateToString(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
};
const TODAY = dayFromNow(0);
const YESTERDAY = dayFromNow(-1);
const TOMORROW = dayFromNow(1);

const data = (description: string, date: string, paid?: boolean) => ({
  description,
  date,
  paid,
  amount: 10,
  type: "expense" as const,
  category: "Outros",
});

const paidByName = (db: Db) =>
  Object.fromEntries(
    db.getAllSync<{ description: string; paid: number | null }>("SELECT description, paid FROM transactions").map((r) => [r.description, r.paid]),
  );
const paidInOrder = (db: Db) =>
  db.getAllSync<{ paid: number }>("SELECT paid FROM transactions ORDER BY id").map((r) => r.paid);

describe("marca de paga/recebida", () => {
  it("instalação antiga: até hoje vira paga, depois de hoje fica pendente", async () => {
    const db = await createSqlJsDatabase();
    db.runSync(
      "CREATE TABLE transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, amount REAL NOT NULL, date TEXT NOT NULL, description TEXT NOT NULL, type TEXT NOT NULL, category_id TEXT NOT NULL)",
    );
    for (const [name, date] of [["ontem", YESTERDAY], ["hoje", TODAY], ["amanhã", TOMORROW]]) {
      db.runSync("INSERT INTO transactions (amount, date, description, type, category_id) VALUES (1, ?, ?, 'expense', 'x')", date, name);
    }
    await open(db);
    expect(paidByName(db)).toEqual({ ontem: 1, hoje: 1, "amanhã": 0 });
  });

  it("abrir de novo não mexe no que a pessoa já marcou", async () => {
    const db = await createSqlJsDatabase();
    let t = await open(db);
    await t.createTransaction(data("atrasada", YESTERDAY, false));
    await t.createTransaction(data("adiantada", TOMORROW, true));
    t = await open(db);
    expect(paidByName(db)).toEqual({ atrasada: 0, adiantada: 1 });
  });

  it("sem escolha vale a data; com escolha vale a escolha", async () => {
    const db = await createSqlJsDatabase();
    const t = await open(db);
    await t.createTransaction(data("hoje", TODAY));
    await t.createTransaction(data("amanhã", TOMORROW));
    await t.importTransactions([data("importada", YESTERDAY)]);
    expect(paidByName(db)).toEqual({ hoje: 1, "amanhã": 0, importada: 1 });
  });

  it("recorrente: a escolha é só do primeiro mês, os próximos ficam pendentes", async () => {
    const db = await createSqlJsDatabase();
    const t = await open(db);
    await t.createRecurringTransactions(data("Aluguel", TODAY, true), 3);
    expect(paidInOrder(db)).toEqual([1, 0, 0]);
  });

  it("parcelada que começou no passado: as que já passaram entram pagas; se a primeira está pendente, todas", async () => {
    const db = await createSqlJsDatabase();
    const t = await open(db);
    const start = addMonthsToDateString("01" + TODAY.slice(2), -2);
    await t.createInstallmentTransactions(data("TV", start, true), 4);
    await t.createInstallmentTransactions(data("Som", start, false), 4);
    expect(paidInOrder(db)).toEqual([1, 1, 1, 0, 0, 0, 0, 0]);
  });

  it("marcar e desmarcar; editar sem dizer nada mantém a marca", async () => {
    const db = await createSqlJsDatabase();
    const t = await open(db);
    await t.createTransaction(data("Luz", TOMORROW));
    const [{ id }] = await t.getAllTransactions();

    await t.setTransactionPaid(id, true);
    await t.updateTransaction(id, data("Luz", TOMORROW));
    expect(paidByName(db)).toEqual({ Luz: 1 });

    await t.updateTransaction(id, data("Luz", TOMORROW, false));
    expect(paidByName(db)).toEqual({ Luz: 0 });
  });

  it("getTransactionsByYear avisa quais despesas são compras no cartão", async () => {
    const db = await createSqlJsDatabase();
    const t = await open(db);
    await t.createTransaction(data("Luz", "05/12/2026"));
    await t.createTransaction(data("Loja", "06/12/2026"));
    const loja = (await t.getAllTransactions()).find((r) => r.description === "Loja")!;
    db.runSync(
      "INSERT INTO card_purchases (card_id, description, amount, date, category, invoice_ref, transaction_id) VALUES (1, 'Loja', 10, '06/12/2026', 'x', '2026-12', ?)",
      loja.id,
    );
    const rows = await t.getTransactionsByYear("2026");
    expect(Object.fromEntries(rows.map((r) => [r.description, r.is_card_purchase]))).toEqual({ Luz: 0, Loja: 1 });
  });
});
