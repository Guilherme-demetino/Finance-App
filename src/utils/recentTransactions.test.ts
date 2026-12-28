import type { DisplayTransaction } from "../types";
import { latestTransactions } from "./recentTransactions";

const item = (id: string, date: string): DisplayTransaction => ({
  id,
  date,
  description: id,
  amount: 1,
  type: "expense",
  color: "",
  icon: "",
});

it("traz os três mais novos até hoje; no mesmo dia, o lançado por último vem antes", () => {
  const items = [
    item("1", "05/12/2026"),
    item("2", "28/12/2026"),
    item("3", "31/12/2026"),
    item("10", "28/12/2026"),
    item("4", "27/12/2026"),
  ];
  expect(latestTransactions(items, new Date(2026, 11, 28)).map(({ id }) => id)).toEqual(["10", "2", "4"]);
});
