import { createSqlJsDatabase } from "../test/sqliteFake";
import { resetDatabase } from "./sqlite";
import { createTransaction, deleteTransaction, getAllTransactions, getTitleHistory } from "./transactions";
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
