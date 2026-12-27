import { buildAlerts } from "./budget/alerts";
import { debtRemaining, sumRemaining } from "./debts";
import { collectDueItems } from "./dueReminders";
import type { DebtRow } from "../types";

const debt: DebtRow = {
  id: 1, person: "Bia", amount: 100, type: "lent", description: null, date: "01/09/2026",
  status: "pending", settled_date: null, due_date: "21/09/2026", paid_amount: 40.1,
};

it("falta o total menos o que já foi pago, em centavos exatos e nunca negativo", () => {
  expect(debtRemaining(debt)).toBe(59.9);
  expect(debtRemaining({ amount: 100 })).toBe(100);
  expect(debtRemaining({ amount: 10, paid_amount: 12 })).toBe(0);
  expect(sumRemaining([{ amount: 0.1 }, { amount: 0.2 }])).toBe(0.3);
});

it("avisos e lembretes cobram só o que falta", () => {
  const today = new Date(2026, 8, 20);
  expect(collectDueItems({ debts: [debt], transactions: [], invoices: [], today })[0].amount).toBe(59.9);
  const alerts = buildAlerts({ budget: null, totalExpense: 0, categories: [], pendingDebts: [debt], today });
  expect(alerts[0].message).toContain("59,90");
});
