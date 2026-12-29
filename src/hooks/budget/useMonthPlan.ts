import { useEffect, useState } from "react";

import { CATEGORY_COLORS } from "../../constants/colors";
import { getMeta, setMeta } from "../../database/appMeta";
import { getBudget } from "../../database/budgets";
import { getAllCategories } from "../../database/categories";
import { getCategoryBudgets } from "../../database/categoryBudgets";
import { getTransactionsByMonth } from "../../database/transactions";
import type { TransactionRow } from "../../types";
import { isBudgetExpense } from "../../utils/budget/monthBudget";
import { buildMonthPlan, type MonthPlan, type PlanMonth } from "../../utils/budget/monthPlan";
import { getMonthNumber, getPreviousMonth, MONTH_NAMES } from "../../utils/dates";
import { isDebtTransaction } from "../../utils/debts";
import { logError } from "../../utils/logger";
import { DEFAULT_CATEGORY_COLORS } from "../useTransactions";

const DISMISSED_KEY = "month_plan_dismissed";
const AVERAGE_MONTHS = 3;
const idOf = ({ month, year }: PlanMonth) => `${year}-${month}`;

/** "Agora não": o convite para montar esse mês não aparece mais. */
export async function dismissMonthPlan(target: PlanMonth): Promise<void> {
  await setMeta(DISMISSED_KEY, idOf(target));
}

async function loadMonthPlan(target: PlanMonth): Promise<MonthPlan | null> {
  const [budget, dismissed] = await Promise.all([getBudget(target.month, target.year), getMeta(DISMISSED_KEY)]);
  if ((budget ?? 0) > 0 || dismissed === idOf(target)) return null;

  const last = getPreviousMonth(target.name, target.year);
  // Só meses completos: montando nos últimos dias do mês, o que ainda está correndo puxaria a média para baixo.
  let period = target.daysUntil > 0 ? last : { month: target.name, year: target.year };
  const periods = Array.from({ length: AVERAGE_MONTHS }, () => (period = getPreviousMonth(period.month, period.year)));

  const [categories, lastGoals, targetGoals, lastBudget, months] = await Promise.all([
    getAllCategories(),
    getCategoryBudgets(getMonthNumber(last.month), last.year),
    getCategoryBudgets(target.month, target.year),
    getBudget(getMonthNumber(last.month), last.year),
    Promise.all(periods.map(({ month, year }) => getTransactionsByMonth(getMonthNumber(month), year))),
  ]);
  const isIncome = (row: TransactionRow) => row.type === "income" && !row.transfer_group_id && !isDebtTransaction(row);

  return buildMonthPlan({
    target,
    lastName: last.month,
    categories: categories
      .filter((category) => category.type === "expense")
      .map(({ name, color }) => ({
        name,
        color: color || DEFAULT_CATEGORY_COLORS[name.trim().toLowerCase()] || CATEGORY_COLORS.categoryNeutral,
      })),
    lastGoals,
    targetGoals,
    lastBudget,
    expenses: months.map((rows) => rows.filter(isBudgetExpense)),
    incomes: months.map((rows) => rows.filter(isIncome)),
  });
}

/**
 * O que oferecer para montar o mês, ou null quando não há o que oferecer (o mês já tem orçamento, a pessoa disse
 * "Agora não" ou ainda não há histórico). `reloadKeys` mudou = lê de novo.
 */
export function useMonthPlan(target: PlanMonth, reloadKeys: { data: unknown; revision: number }): MonthPlan | null {
  const { month, year, daysUntil } = target;
  const { data, revision } = reloadKeys;
  const [plan, setPlan] = useState<MonthPlan | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadMonthPlan({ month, year, daysUntil, name: MONTH_NAMES[Number(month) - 1] })
      .then((loaded) => {
        if (!cancelled) setPlan(loaded);
      })
      .catch((error) => logError("Erro ao preparar o orçamento do mês:", error));
    return () => {
      cancelled = true;
    };
  }, [month, year, daysUntil, data, revision]);

  return plan;
}
