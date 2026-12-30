import { createSqlJsDatabase } from "../test/sqliteFake";
import { debtDue } from "../utils/debts";

// Banco de verdade em memória no lugar do expo-sqlite.
const mockState: { db: unknown } = { db: null };
jest.mock("expo-sqlite", () => ({ openDatabaseSync: () => mockState.db }));

async function open(db: Awaited<ReturnType<typeof createSqlJsDatabase>>) {
  jest.resetModules();
  mockState.db = db;
  await jest.requireActual<typeof import("./sqlite")>("./sqlite").initDatabase();
  return jest.requireActual<typeof import("./debts")>("./debts");
}

const TRIP = { person: "Mariana", amount: 100, type: "lent" as const, description: "Passagem", dueDate: "31/01/2027" };

it("atualizar um banco antigo não muda as dívidas que já existiam", async () => {
  const db = await createSqlJsDatabase();
  db.runSync(
    "CREATE TABLE debts (id INTEGER PRIMARY KEY AUTOINCREMENT, person TEXT NOT NULL, amount REAL NOT NULL, type TEXT NOT NULL, description TEXT, date TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', settled_date TEXT, due_date TEXT, paid_amount REAL NOT NULL DEFAULT 0)",
  );
  db.runSync("INSERT INTO debts (person, amount, type, date, due_date, paid_amount) VALUES ('Mãe', 150, 'borrowed', '01/12/2026', '15/01/2027', 50)");
  const before = db.getAllSync("SELECT * FROM debts") as object[];

  const debts = await open(db);
  await open(db); // abrir de novo também não mexe
  const [row] = await debts.getAllDebts();
  expect(row).toEqual({ ...before[0], installments: null });
  expect(debtDue(row)).toEqual({ date: "15/01/2027", amount: 100, label: null });
});

it("cria, paga, desfaz e edita uma dívida parcelada", async () => {
  const debts = await open(await createSqlJsDatabase());
  const due = async () => debtDue((await debts.getAllDebts())[0]);
  await debts.createDebt({ ...TRIP, date: "29/12/2026", installments: 3 });
  expect(await due()).toEqual({ date: "31/01/2027", amount: 33.33, label: "Parcela 1 de 3" });

  await debts.registerDebtPayment(1, 33.33, "31/01/2027");
  expect(await due()).toEqual({ date: "28/02/2027", amount: 33.33, label: "Parcela 2 de 3" });
  await debts.registerDebtPayment(1, 66.67, "28/02/2027");
  expect((await debts.getAllDebts())[0].status).toBe("settled");

  await debts.undoDebtPayment(1, 66.67, null);
  expect((await due()).label).toBe("Parcela 2 de 3");

  await debts.updateDebt(1, { ...TRIP, installments: null, paidAmount: 33.33 });
  expect(await due()).toEqual({ date: "31/01/2027", amount: 66.67, label: null });
});
