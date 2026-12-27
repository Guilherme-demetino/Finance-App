import type { DebtRow } from "../types";

const toCents = (value: number) => Math.round(value * 100) / 100;

/** Quanto ainda falta receber/pagar de uma dívida pendente. É este o valor a cobrar, avisar e somar, não o total. */
export function debtRemaining(debt: Pick<DebtRow, "amount" | "paid_amount">): number {
  return Math.max(0, toCents(debt.amount - (debt.paid_amount ?? 0)));
}

/** Soma do que falta, sem sobra de centavo quebrado. */
export function sumRemaining(debts: Pick<DebtRow, "amount" | "paid_amount">[]): number {
  return toCents(debts.reduce((sum, debt) => sum + debtRemaining(debt), 0));
}
