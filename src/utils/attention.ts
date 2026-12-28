import type { TransactionRow } from "../types";
import type { AppAlert } from "./budget/alerts";
import { parseDateString } from "./dates";
import { billStatus, toMonthBills, type MonthBill } from "./monthBills";

/** Uma linha do "Precisa de atenção": conta para marcar na hora ou aviso que se resolve em outra aba. */
export type AttentionItem =
  | { kind: "bill"; id: string; urgent: boolean; bill: MonthBill }
  | { kind: "alert"; id: string; urgent: boolean; alert: AppAlert };

/** Quantas linhas aparecem antes do "Ver mais". */
export const ATTENTION_LIMIT = 4;

/**
 * Contas atrasadas (de qualquer mês) ou de hoje, junto com os avisos. O que já passou do prazo ou estourou vem
 * primeiro; em cada grupo, as contas antes dos avisos, da mais antiga para a mais nova.
 */
export function buildAttention(unpaid: TransactionRow[], alerts: AppAlert[], today: Date): AttentionItem[] {
  const bills = toMonthBills(unpaid, today)
    .filter((bill) => ["late", "today"].includes(billStatus(bill, today)))
    .sort((a, b) => parseDateString(a.date).getTime() - parseDateString(b.date).getTime() || a.id - b.id);
  const items: AttentionItem[] = [
    ...bills.map((bill) => ({
      kind: "bill" as const,
      id: `bill-${bill.id}`,
      urgent: billStatus(bill, today) === "late",
      bill,
    })),
    ...alerts.map((alert) => ({ kind: "alert" as const, id: alert.id, urgent: alert.level === "danger", alert })),
  ];
  return [...items.filter((item) => item.urgent), ...items.filter((item) => !item.urgent)];
}
