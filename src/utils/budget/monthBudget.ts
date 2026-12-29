import type { CategoryBudgetItem } from "../../hooks/budget/useCategoryBudgets";
import { isDebtTransaction } from "../debts";
import { WARNING_THRESHOLD } from "./alerts";

/** O que o orçamento, as metas e as médias somam: despesas, sem transferências entre contas nem acerto de dívidas. */
export function isBudgetExpense(row: { type: string; transfer_group_id?: string | null; category_id: string }): boolean {
  return row.type === "expense" && !row.transfer_group_id && !isDebtTransaction(row);
}

/** Onde o mês mostrado está em relação a hoje. Fora do mês atual não há "por dia" nem marca de hoje. */
export type MonthPace =
  | { kind: "past" | "future" }
  | {
      kind: "current";
      /** Dias que faltam, contando hoje. */
      daysLeft: number;
      /** Quanto do mês já passou, de 0 a 100, contando hoje. */
      elapsedPercent: number;
      /** Último dia do mês, "31/12". */
      lastDay: string;
    };

/** `month` e `year` em número ("12", "2026"), como os guardados no banco. */
export function monthPace(shown: { month: string; year: string }, today: { day: string; month: string; year: string }): MonthPace {
  const difference = Number(shown.year) * 12 + Number(shown.month) - (Number(today.year) * 12 + Number(today.month));
  if (difference !== 0) return { kind: difference < 0 ? "past" : "future" };
  const daysInMonth = new Date(Number(shown.year), Number(shown.month), 0).getDate();
  return {
    kind: "current",
    daysLeft: daysInMonth - Number(today.day) + 1,
    elapsedPercent: Math.round((Number(today.day) / daysInMonth) * 100),
    lastDay: `${daysInMonth}/${shown.month}`,
  };
}

export type UsageLevel = "ok" | "warning" | "over";

/** Os mesmos limites dos avisos do Início e das notificações: âmbar em 80%, vermelho em 100%. */
export function usageLevel(spent: number, limit: number): UsageLevel {
  const usage = limit > 0 ? spent / limit : 0;
  if (usage >= 1) return "over";
  return usage >= WARNING_THRESHOLD ? "warning" : "ok";
}

/** Porcentagem inteira, para baixo: 99,6% ainda não é 100%. */
export function usagePercent(spent: number, limit: number): number {
  return limit > 0 ? Math.floor((spent / limit) * 100 + 1e-9) : 0;
}

/**
 * Separa as categorias com meta (a mais perto do limite primeiro) das sem meta (a que mais gastou primeiro).
 */
export function splitByGoal(items: CategoryBudgetItem[]): { withGoal: CategoryBudgetItem[]; withoutGoal: CategoryBudgetItem[] } {
  const usage = (item: CategoryBudgetItem) => item.spent / (item.goal ?? 1);
  return {
    withGoal: items.filter((item) => item.goal !== null && item.goal > 0).sort((a, b) => usage(b) - usage(a)),
    withoutGoal: items.filter((item) => item.goal === null || item.goal <= 0).sort((a, b) => b.spent - a.spent),
  };
}

/** O que sobra do orçamento depois de somar as metas; negativo quando elas passam dele. null sem orçamento ou sem metas. */
export function unassignedBudget(budget: number | null, items: CategoryBudgetItem[]): number | null {
  const goals = items.reduce((sum, item) => sum + (item.goal ?? 0), 0);
  if (budget === null || budget <= 0 || goals === 0) return null;
  return Math.round((budget - goals) * 100) / 100;
}

export interface CoverSuggestion {
  donor: CategoryBudgetItem;
  /** Quanto a categoria passou da meta: o que sai de uma e entra na outra. */
  amount: number;
}

const cents = (value: number) => Math.round(value * 100) / 100;

/** Quem pode cobrir uma categoria que passou da meta: a que mais sobra, se ela cobrir tudo. */
export function coverSuggestion(item: CategoryBudgetItem, items: CategoryBudgetItem[]): CoverSuggestion | null {
  const amount = cents(item.spent - (item.goal ?? 0));
  if (item.goal === null || item.goal <= 0 || amount <= 0) return null;
  const left = (other: CategoryBudgetItem) => cents((other.goal ?? 0) - other.spent);
  const donors = items.filter(
    (other) => other.category !== item.category && other.goal !== null && other.goal > amount && left(other) >= amount,
  );
  if (donors.length === 0) return null;
  return { donor: donors.reduce((best, other) => (left(other) > left(best) ? other : best)), amount };
}

/** Média por mês, em reais inteiros. Conta só os meses com algum gasto: quem começou agora não tem a média puxada para baixo. */
export function monthlyAverages(months: { category_id: string; amount: number }[][]): Record<string, number> {
  const used = months.filter((rows) => rows.length > 0);
  const totals: Record<string, number> = {};
  used.flat().forEach((row) => {
    const key = (row.category_id || "").trim().toLowerCase();
    if (key) totals[key] = (totals[key] ?? 0) + row.amount;
  });
  return Object.fromEntries(Object.entries(totals).map(([key, total]) => [key, Math.round(total / used.length)]));
}
