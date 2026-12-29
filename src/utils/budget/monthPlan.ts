import { CATEGORY_COLORS } from "../../constants/colors";
import { MONTH_NAMES } from "../dates";
import { monthlyAverages } from "./monthBudget";

/** Nos últimos dias do mês o Orçamento já convida a montar o mês seguinte. */
export const PLAN_AHEAD_DAYS = 5;
/** Sem nenhuma meta ainda, quantas categorias entram na lista; o resto fica na reserva "Sem meta". */
const MAX_SUGGESTED = 5;

export interface PlanMonth {
  /** Em número, como no banco: "01". */
  month: string;
  year: string;
  /** "Janeiro". */
  name: string;
  /** Dias até o mês começar; 0 = é o mês atual. */
  daysUntil: number;
}

/** O mês que faz sentido montar hoje: o seguinte, nos últimos dias; senão, o atual. */
export function monthToPlan(today: { day: string; month: string; year: string }): PlanMonth {
  const month = Number(today.month);
  const year = Number(today.year);
  const daysLeft = new Date(year, month, 0).getDate() - Number(today.day) + 1; // contando hoje
  const isNext = daysLeft <= PLAN_AHEAD_DAYS;
  const target = new Date(year, month - 1 + (isNext ? 1 : 0), 1);
  return {
    month: String(target.getMonth() + 1).padStart(2, "0"),
    year: String(target.getFullYear()),
    name: MONTH_NAMES[target.getMonth()],
    daysUntil: isNext ? daysLeft : 0,
  };
}

export type PlanSource = "average" | "last";

export interface PlanRow {
  category: string;
  color: string;
  /** Meta do mês anterior; null = não tinha. */
  last: number | null;
  /** Meta que o mês a montar já tem, definida nele ou que repete; null = nenhuma. */
  current: number | null;
  /** Gasto médio por mês, em reais inteiros. */
  average: number;
}

export interface MonthPlan {
  target: PlanMonth;
  /** Nome do mês anterior ao que vai ser montado: "Dezembro". */
  lastName: string;
  rows: PlanRow[];
  /** O que fica para as categorias sem meta, em cada ponto de partida. */
  reserve: Record<PlanSource, number>;
  /** Média do que entrou por mês; 0 quando não há receitas. */
  income: number;
  /** Pontos de partida que têm algo a oferecer; o primeiro já vem marcado. */
  sources: PlanSource[];
}

/** O que foi escolhido: o orçamento do mês e a meta de cada categoria. */
export interface MonthPlanResult {
  total: number;
  goals: { category: string; amount: number }[];
}

interface Entry {
  category_id: string;
  amount: number;
}
interface Goal {
  category: string;
  amount: number;
}

const keyOf = (name: string) => (name || "").trim().toLowerCase();
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** Média por mês, em reais inteiros, só dos meses com algum valor. */
function monthlyAverage(months: Entry[][]): number {
  const used = months.filter((rows) => rows.length > 0);
  return used.length === 0 ? 0 : Math.round(sum(used.flat().map((row) => row.amount)) / used.length);
}

/**
 * Junta tudo o que a tela "Montar o mês" precisa, ou null quando não há de onde partir (nem gastos, nem orçamento
 * anterior). `expenses` e `incomes` são os 3 últimos meses completos, sem transferências.
 */
export function buildMonthPlan(data: {
  target: PlanMonth;
  lastName: string;
  categories: { name: string; color: string }[];
  /** Metas do mês anterior. */
  lastGoals: Goal[];
  /** Metas que o mês a montar já tem (definidas nele ou que repetem). */
  targetGoals: Goal[];
  lastBudget: number | null;
  expenses: Entry[][];
  incomes: Entry[][];
}): MonthPlan | null {
  const { target, lastName, categories, expenses } = data;
  const averages = monthlyAverages(expenses);
  const averageTotal = monthlyAverage(expenses);

  const byKey = (goals: Goal[]) => new Map(goals.filter((goal) => goal.amount > 0).map((goal) => [keyOf(goal.category), goal]));
  const lastGoals = byKey(data.lastGoals);
  const targetGoals = byKey(data.targetGoals);
  const withGoal = new Set([...lastGoals.keys(), ...targetGoals.keys()]);
  const known = new Map(categories.map((category) => [keyOf(category.name), category]));
  const toRow = (key: string): PlanRow => ({
    category: known.get(key)?.name ?? (lastGoals.get(key) ?? targetGoals.get(key))?.category ?? key,
    color: known.get(key)?.color ?? CATEGORY_COLORS.categoryNeutral,
    last: lastGoals.get(key)?.amount ?? null,
    current: targetGoals.get(key)?.amount ?? null,
    average: averages[key] ?? 0,
  });
  const byAverage = (keys: string[]) => keys.map(toRow).sort((a, b) => b.average - a.average || (b.last ?? 0) - (a.last ?? 0));
  const rows =
    withGoal.size > 0
      ? byAverage([...withGoal])
      : byAverage(Object.keys(averages).filter((key) => known.has(key) && averages[key] > 0)).slice(0, MAX_SUGGESTED);

  const lastBudget = data.lastBudget ?? 0;
  const sources: PlanSource[] = [];
  if (averageTotal > 0) sources.push("average");
  if (lastBudget > 0 || lastGoals.size > 0) sources.push("last");
  if (sources.length === 0) return null;

  const rest = (total: number, used: number) => Math.max(0, Math.round((total - used) * 100) / 100);
  return {
    target,
    lastName,
    rows,
    reserve: {
      average: rest(averageTotal, sum(rows.map((row) => row.average))),
      last: rest(lastBudget, sum(rows.map((row) => row.last ?? row.current ?? 0))),
    },
    income: monthlyAverage(data.incomes),
    sources,
  };
}

/** O valor de cada linha no ponto de partida escolhido, na ordem de `rows`. */
export function planAmounts(plan: MonthPlan, source: PlanSource): number[] {
  return plan.rows.map((row) => (source === "average" ? row.average : (row.last ?? row.current ?? 0)));
}
