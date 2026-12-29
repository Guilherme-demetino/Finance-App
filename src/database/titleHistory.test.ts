import { createSqlJsDatabase } from "../test/sqliteFake";
import { resetDatabase } from "./sqlite";
import { createTransaction, deleteTransaction, createRecurringTransactions, getAllTransactions, getCategoryUsage, getTitleHistory } from "./transactions";
import { createTransfer } from "./transfers";

const mockState: { db: unknown } = { db: null };
jest.mock("expo-sqlite", () => ({ openDatabaseSync: () => mockState.db }));

it("um registro por título, o mais novo primeiro, sem transferências nem o que está na Lixeira", async () => {
  mockState.db = await createSqlJsDatabase();
  await resetDatabase();
  const add = (description: string, category: string) =>
    createTransaction({ description, category, amount: 10, date: "01/09/2026", type: "expense" });
  await add("Uber", "Outros");
  await add("Mercado", "Alimentação");
  await add("Uber", "Transporte");
  await add("Apagado", "Outros");
  await createTransfer({ amount: 5, date: "02/09/2026", fromAccount: "Carteira", toAccount: "Poupança" });
  await deleteTransaction((await getAllTransactions()).find((row) => row.description === "Apagado")!.id);

  const rows = await getTitleHistory();

  expect(rows.map((row) => [row.description, row.category_id])).toEqual([
    ["Uber", "Transporte"],
    ["Mercado", "Alimentação"],
  ]);
});

it("categorias mais usadas: uma série conta uma vez, e a Lixeira e as transferências não contam", async () => {
  mockState.db = await createSqlJsDatabase();
  await resetDatabase();
  const base = { amount: 10, date: "01/09/2026", type: "expense" as const };
  await createRecurringTransactions({ ...base, description: "Aluguel", category: "Moradia" }, 12);
  await createTransaction({ ...base, description: "Uber", category: "Transporte" });
  await createTransaction({ ...base, description: "Ônibus", category: "Transporte" });
  await createTransaction({ ...base, description: "Apagado", category: "Lazer" });
  await createTransfer({ amount: 5, date: "02/09/2026", fromAccount: "Carteira", toAccount: "Poupança" });
  await deleteTransaction((await getAllTransactions()).find((row) => row.description === "Apagado")!.id);

  expect((await getCategoryUsage()).map((row) => row.category_id)).toEqual(["Transporte", "Moradia"]);
});
