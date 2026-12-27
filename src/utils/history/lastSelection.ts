import { MONTH_NAMES } from "../dates";
import {
  DEFAULT_HISTORY_VIEW,
  EMPTY_HISTORY_FILTERS,
  HISTORY_SORTS,
  HISTORY_TYPES,
  validateFilters,
  type HistoryFilters,
  type HistoryView,
} from "./historyFilters";

/**
 * Última escolha do usuário no topo do app (mês, ano, conta em foco) e nos filtros do
 * Histórico, para o app abrir de onde parou em vez de voltar para o mês atual.
 * Lógica pura: ler/validar o que foi salvo. O armazenamento fica em lastSelectionStorage.ts.
 *
 * Regra geral: qualquer valor salvo estranho (mês que não existe, conta apagada, filtro
 * inválido) é ignorado e o app usa o padrão, em vez de abrir numa tela vazia ou quebrada.
 */

/** Chaves da tabela app_meta. */
export const LAST_SELECTION_KEYS = {
  month: "last_selected_month",
  year: "last_selected_year",
  account: "last_selected_account",
  historyFilters: "last_history_filters",
  historyView: "last_history_view",
  formAccount: "last_form_account",
} as const;

/** Mês salvo, se for um nome de mês válido ("Janeiro"...); senão null (usa o mês atual). */
export function parseSavedMonth(raw: string | null): string | null {
  return raw !== null && MONTH_NAMES.includes(raw) ? raw : null;
}

/** Ano salvo, se ainda está entre os anos que o seletor oferece; senão null (usa o ano atual). */
export function parseSavedYear(raw: string | null, years: readonly string[]): string | null {
  return raw !== null && years.includes(raw) ? raw : null;
}

/** Texto salvo para "todas as contas". */
const ALL_ACCOUNTS = "";

export const serializeAccount = (account: string | null): string => account ?? ALL_ACCOUNTS;

/**
 * Conta salva. `undefined` = nada salvo (mantém o padrão); null = todas as contas.
 * Conta que não existe mais (apagada, ou dados zerados/restaurados) volta para todas.
 */
export function parseSavedAccount(
  raw: string | null,
  existingAccounts: readonly string[],
): string | null | undefined {
  if (raw === null) return undefined;
  if (raw === ALL_ACCOUNTS) return null;
  const wanted = raw.trim().toLowerCase();
  const match = existingAccounts.find((name) => name.trim().toLowerCase() === wanted);
  return match ?? null;
}

export const serializeHistoryFilters = (filters: HistoryFilters): string => JSON.stringify(filters);

const isAmount = (value: unknown): value is number | null =>
  value === null || (typeof value === "number" && Number.isFinite(value));

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

/** Filtros salvos do Histórico; qualquer coisa inválida volta para "sem filtros". */
export function parseSavedHistoryFilters(raw: string | null): HistoryFilters {
  if (!raw) return EMPTY_HISTORY_FILTERS;
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) return EMPTY_HISTORY_FILTERS;
    const { minAmount, maxAmount, categories, accounts, period } = data as Record<string, unknown>;

    const validPeriod =
      period === null ||
      (typeof period === "object" &&
        typeof (period as Record<string, unknown>).from === "string" &&
        typeof (period as Record<string, unknown>).to === "string");

    if (!isAmount(minAmount) || !isAmount(maxAmount) || !isStringList(categories) || !validPeriod) {
      return EMPTY_HISTORY_FILTERS;
    }

    const filters: HistoryFilters = {
      minAmount,
      maxAmount,
      categories,
      // Salvo antes de existir o filtro de conta: sem contas marcadas.
      accounts: isStringList(accounts) ? accounts : [],
      period: period === null ? null : { from: (period as { from: string }).from, to: (period as { to: string }).to },
    };
    return validateFilters(filters) === null ? filters : EMPTY_HISTORY_FILTERS;
  } catch {
    return EMPTY_HISTORY_FILTERS;
  }
}

export const serializeHistoryView = (view: HistoryView): string => JSON.stringify(view);

/** Tipo e ordem salvos; o que não for uma opção conhecida volta para o padrão, sem perder o outro. */
export function parseSavedHistoryView(raw: string | null): HistoryView {
  if (!raw) return DEFAULT_HISTORY_VIEW;
  try {
    const data = JSON.parse(raw) as Record<string, unknown> | null;
    return {
      type: HISTORY_TYPES.find((type) => type === data?.type) ?? DEFAULT_HISTORY_VIEW.type,
      sort: HISTORY_SORTS.find((sort) => sort === data?.sort) ?? DEFAULT_HISTORY_VIEW.sort,
    };
  } catch {
    return DEFAULT_HISTORY_VIEW;
  }
}
