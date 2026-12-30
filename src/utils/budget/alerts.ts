import type { DebtRow } from "../../types";
import { debtDue } from "../debts";
import { formatCurrency } from "../currency";
import type { InvoiceDue } from "../creditCards/creditCards";
import { parseDateString } from "../dates";

type AlertLevel = "warning" | "danger";

export interface AppAlert {
  id: string;
  level: AlertLevel;
  /** Do que se trata: "Pagar João", "Fatura Nubank", "Mercado". */
  title: string;
  /** O que aconteceu: "Vence hoje · R$ 50,00", "92% da meta usada". */
  detail: string;
  /** Aba em que o aviso se resolve (toque no aviso do Início). */
  screen: "budget" | "debts" | "cards";
}

interface CategoryUsage {
  category: string;
  spent: number;
  goal: number | null;
}

// A partir de quanto da meta/orçamento usado o aviso amarelo aparece.
export const WARNING_THRESHOLD = 0.8;
// Quantos dias antes do vencimento a dívida já entra nos avisos.
const DEBT_DUE_SOON_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

function daysUntil(dueDate: string, today: Date): number {
  const todayStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ).getTime();
  return Math.round((parseDateString(dueDate).getTime() - todayStart) / DAY_MS);
}

const dueWhen = (days: number) =>
  days === 0 ? "Vence hoje" : `Vence em ${days} ${days === 1 ? "dia" : "dias"}`;

/**
 * Monta os avisos do Início: orçamento e metas por categoria estourando ou
 * perto disso, e dívidas e faturas de cartão vencidas ou perto de vencer. Os mais graves vêm
 * primeiro. `includeSpendingAlerts` deve ser false ao olhar meses que não
 * são o atual, onde falar de "orçamento estourando" não faz sentido.
 */
export function buildAlerts(params: {
  budget: number | null;
  totalExpense: number;
  categories: CategoryUsage[];
  pendingDebts: DebtRow[];
  /** Faturas de cartão por pagar (ver unpaidInvoiceDues). */
  invoices?: InvoiceDue[];
  today?: Date;
  includeSpendingAlerts?: boolean;
}): AppAlert[] {
  const {
    budget,
    totalExpense,
    categories,
    pendingDebts,
    invoices = [],
    today = new Date(),
    includeSpendingAlerts = true,
  } = params;
  const alerts: AppAlert[] = [];

  if (includeSpendingAlerts) {
    if (budget !== null && budget > 0) {
      const usage = totalExpense / budget;
      if (usage >= 1) {
        alerts.push({
          id: "budget",
          level: "danger",
          title: "Orçamento do mês",
          detail: `Estourou em ${formatCurrency(totalExpense - budget)}`,
          screen: "budget",
        });
      } else if (usage >= WARNING_THRESHOLD) {
        alerts.push({
          id: "budget",
          level: "warning",
          title: "Orçamento do mês",
          detail: `${Math.floor(usage * 100)}% usado`,
          screen: "budget",
        });
      }
    }

    categories.forEach((item) => {
      if (item.goal === null || item.goal <= 0) return;
      const usage = item.spent / item.goal;
      if (usage >= 1) {
        alerts.push({
          id: `category-${item.category}`,
          level: "danger",
          title: item.category,
          detail: `Meta estourada em ${formatCurrency(item.spent - item.goal)}`,
          screen: "budget",
        });
      } else if (usage >= WARNING_THRESHOLD) {
        alerts.push({
          id: `category-${item.category}`,
          level: "warning",
          title: item.category,
          detail: `${Math.floor(usage * 100)}% da meta usada`,
          screen: "budget",
        });
      }
    });
  }

  pendingDebts.forEach((debt) => {
    const due = debtDue(debt);
    if (!due.date) return;
    const days = daysUntil(due.date, today);
    const action = debt.type === "lent" ? "Cobrar" : "Pagar";
    const value = formatCurrency(due.amount) + (due.label ? ` · ${due.label.toLowerCase()}` : "");

    if (days < 0) {
      alerts.push({
        id: `debt-${debt.id}`,
        level: "danger",
        title: `${action} ${debt.person}`,
        detail: `Venceu em ${due.date} · ${value}`,
        screen: "debts",
      });
    } else if (days <= DEBT_DUE_SOON_DAYS) {
      alerts.push({
        id: `debt-${debt.id}`,
        level: "warning",
        title: `${action} ${debt.person}`,
        detail: `${dueWhen(days)} · ${value}`,
        screen: "debts",
      });
    }
  });

  invoices.forEach((invoice) => {
    const days = daysUntil(invoice.dueDate, today);
    const value = formatCurrency(invoice.amount);

    if (days < 0) {
      alerts.push({
        id: invoice.id,
        level: "danger",
        title: `Fatura ${invoice.cardName}`,
        detail: `Venceu em ${invoice.dueDate} · ${value}`,
        screen: "cards",
      });
    } else if (days <= DEBT_DUE_SOON_DAYS) {
      alerts.push({
        id: invoice.id,
        level: "warning",
        title: `Fatura ${invoice.cardName}`,
        detail: `${dueWhen(days)} · ${value}`,
        screen: "cards",
      });
    }
  });

  // Sort estável: graves primeiro, mantendo a ordem de criação dentro do nível.
  return alerts
    .map((alert, index) => ({ alert, index }))
    .sort((a, b) => {
      if (a.alert.level !== b.alert.level) {
        return a.alert.level === "danger" ? -1 : 1;
      }
      return a.index - b.index;
    })
    .map(({ alert }) => alert);
}
