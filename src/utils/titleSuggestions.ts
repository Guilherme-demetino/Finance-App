import type { TransactionRow, TransactionType } from "../types";
import { normalizeText } from "./statements/statementParsing";

/** Um lançamento antigo, com o que dá para reaproveitar num novo de mesmo título. */
export type TitleHistoryRow = Pick<TransactionRow, "description" | "type" | "category_id" | "account">;

export interface TitleSuggestion {
  title: string;
  type: TransactionType;
  category: string;
  account: string;
}

const MIN_TYPED = 2;
const MAX_SUGGESTIONS = 3;

/** A parcela guarda "Notebook (2/10)": o título de verdade é sem o número. */
const withoutInstallment = (description: string) => description.replace(/\s*\(\d+\/\d+\)$/, "").trim();

/**
 * Títulos já usados que combinam com o que foi digitado (sem ligar para acento e maiúscula), do lançamento mais novo
 * para o mais antigo. Vale o começo de qualquer palavra: "extra" acha "Mercado Extra". `history` já vem do mais novo.
 */
export function suggestTitles(history: TitleHistoryRow[], typed: string): TitleSuggestion[] {
  const wanted = normalizeText(typed);
  if (wanted.length < MIN_TYPED) return [];
  const found = new Map<string, TitleSuggestion>();
  for (const row of history) {
    const title = withoutInstallment(row.description ?? "");
    const normalized = normalizeText(title);
    const key = `${row.type}:${normalized}`;
    if (found.has(key) || !` ${normalized}`.includes(` ${wanted}`)) continue;
    found.set(key, { title, type: row.type, category: row.category_id, account: row.account ?? "" });
    if (found.size === MAX_SUGGESTIONS) break;
  }
  return [...found.values()];
}
