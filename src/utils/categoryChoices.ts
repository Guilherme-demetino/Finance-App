import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from "../constants/categories";
import type { CategoryRow, TransactionType } from "../types";

/** Quantas vezes uma categoria foi lançada há pouco tempo, da mais para a menos usada. */
export interface CategoryUsageRow {
  type: TransactionType;
  category_id: string;
}

const isIncomeRow = (row: CategoryRow) => String(row.type).trim().toLowerCase() === "income";

/** As categorias que dá para escolher num tipo: as padrão primeiro, depois as que a pessoa criou. */
export function categoryNames(type: TransactionType, rows: CategoryRow[]): string[] {
  const defaults = type === "income" ? DEFAULT_INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;
  const custom = rows.filter((row) => isIncomeRow(row) === (type === "income")).map((row) => String(row.name).trim());
  return [...new Set([...defaults, ...custom])];
}

/** O registro de uma categoria que a pessoa criou, ou null para as padrão, que não podem ser apagadas. */
export function customCategory(type: TransactionType, name: string, rows: CategoryRow[]): CategoryRow | null {
  const defaults = type === "income" ? DEFAULT_INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;
  if (defaults.includes(name)) return null;
  return rows.find((row) => String(row.name).trim() === name && isIncomeRow(row) === (type === "income")) ?? null;
}

/**
 * As categorias em destaque no lançamento rápido: as mais usadas do tipo e, enquanto há pouco histórico, as padrão.
 * Uma categoria apagada não volta. A escolhida em "Outras…" entra no lugar da última, para continuar à vista.
 */
export function topCategories(
  type: TransactionType,
  usage: CategoryUsageRow[],
  names: string[],
  selected: string,
  limit = 5,
): string[] {
  const used = usage.filter((row) => row.type === type && names.includes(row.category_id)).map((row) => row.category_id);
  const top = [...new Set([...used, ...names])].slice(0, limit);
  if (!selected || top.includes(selected)) return top;
  return [...top.slice(0, limit - 1), selected];
}
