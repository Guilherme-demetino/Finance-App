import { DEFAULT_ACCOUNT_NAME, getAllAccounts } from "../database/accounts";
import { getMeta, setMeta } from "../database/appMeta";
import { accountOptions } from "../hooks/useAccounts";
import type { HistoryFilters, HistoryView } from "../utils/history/historyFilters";
import {
  LAST_SELECTION_KEYS,
  parseSavedAccount,
  parseSavedHistoryFilters,
  parseSavedHistoryView,
  parseSavedMonth,
  parseSavedYear,
  serializeAccount,
  serializeHistoryFilters,
  serializeHistoryView,
} from "../utils/history/lastSelection";
import { logError } from "../utils/logger";

/**
 * Lê e grava a última escolha do usuário (tabela app_meta, que sobrevive a "Zerar dados"
 * e a restaurar backup). Falha ao ler = usa o padrão; falha ao gravar só é registrada,
 * nunca atrapalha a troca de mês/conta/filtro na tela.
 */

async function save(key: string, value: string): Promise<void> {
  try {
    await setMeta(key, value);
  } catch (error) {
    logError("Erro ao salvar a última escolha:", error);
  }
}

async function read<T>(key: string, parse: (raw: string | null) => T | Promise<T>, fallback: T): Promise<T> {
  try {
    return await parse(await getMeta(key));
  } catch (error) {
    logError("Erro ao ler a última escolha:", error);
    return fallback;
  }
}

export const loadLastMonth = () => read(LAST_SELECTION_KEYS.month, parseSavedMonth, null);
export const saveLastMonth = (month: string) => save(LAST_SELECTION_KEYS.month, month);

export const loadLastYear = (years: readonly string[]) =>
  read(LAST_SELECTION_KEYS.year, (raw) => parseSavedYear(raw, years), null);
export const saveLastYear = (year: string) => save(LAST_SELECTION_KEYS.year, year);

/** `undefined` = nada salvo; null = todas as contas. Confere se a conta ainda existe. */
export const loadLastAccount = () =>
  read<string | null | undefined>(
    LAST_SELECTION_KEYS.account,
    async (raw) => {
      if (raw === null) return undefined;
      const names = accountOptions(await getAllAccounts()).map((option) => option.name);
      return parseSavedAccount(raw, names);
    },
    undefined,
  );
export const saveLastAccount = (account: string | null) => save(LAST_SELECTION_KEYS.account, serializeAccount(account));

/**
 * Conta em que uma transação nova começa: a que está em foco no painel ou a última usada no formulário.
 * Conta que não existe mais é pulada; sem nenhuma das duas, vale a padrão.
 */
export async function resolveFormAccount(focused: string | null): Promise<string> {
  return read(
    LAST_SELECTION_KEYS.formAccount,
    async (raw) => {
      const names = accountOptions(await getAllAccounts()).map((option) => option.name);
      return (focused && parseSavedAccount(focused, names)) || (raw && parseSavedAccount(raw, names)) || DEFAULT_ACCOUNT_NAME;
    },
    DEFAULT_ACCOUNT_NAME,
  );
}
export const saveLastFormAccount = (account: string) => save(LAST_SELECTION_KEYS.formAccount, account);

export const loadLastHistoryFilters = () =>
  read(LAST_SELECTION_KEYS.historyFilters, (raw) => (raw === null ? null : parseSavedHistoryFilters(raw)), null);
export const saveLastHistoryFilters = (filters: HistoryFilters) =>
  save(LAST_SELECTION_KEYS.historyFilters, serializeHistoryFilters(filters));

/** `undefined` = nada salvo (ou falha ao ler): fica o padrão. */
export const loadLastHistoryView = () =>
  read<HistoryView | undefined>(
    LAST_SELECTION_KEYS.historyView,
    (raw) => (raw === null ? undefined : parseSavedHistoryView(raw)),
    undefined,
  );
export const saveLastHistoryView = (view: HistoryView) =>
  save(LAST_SELECTION_KEYS.historyView, serializeHistoryView(view));
