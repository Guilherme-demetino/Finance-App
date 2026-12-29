import type { TransactionType } from "../types";
import { suggestTitles, type TitleSuggestion } from "../utils/titleSuggestions";
import { useTitleHistory } from "./useTitleHistory";

interface TitleSuggestionsOptions {
  /** Desligado (fechado ou editando), não lê o histórico nem sugere nada. */
  enabled: boolean;
  title: string;
  type: TransactionType;
  category: string;
  account: string;
  /** Categorias e contas que existem hoje. */
  categoriesOf: (type: TransactionType) => string[];
  accountNames: string[];
  selectType: (type: TransactionType) => void;
  setTitle: (title: string) => void;
  setCategory: (category: string) => void;
  setAccount: (account: string) => void;
}

/** Lançamentos parecidos com o título digitado e o toque que preenche título, tipo, categoria e conta. */
export function useTitleSuggestions(options: TitleSuggestionsOptions) {
  const { enabled, title, type, category, account, categoriesOf, accountNames } = options;
  const history = useTitleHistory(enabled);

  // Categoria ou conta apagada desde então não volta: fica a que já estava escolhida (ou a padrão do tipo).
  const knownCategory = (item: TitleSuggestion) => (categoriesOf(item.type).includes(item.category) ? item.category : null);
  const knownAccount = (item: TitleSuggestion) => (accountNames.includes(item.account) ? item.account : null);

  const applySuggestion = (item: TitleSuggestion) => {
    options.selectType(item.type);
    options.setTitle(item.title);
    const nextCategory = knownCategory(item);
    if (nextCategory) options.setCategory(nextCategory);
    const nextAccount = knownAccount(item);
    if (nextAccount) options.setAccount(nextAccount);
  };

  // A que já está toda preenchida no formulário não precisa continuar aparecendo.
  const isApplied = (item: TitleSuggestion) =>
    item.title === title.trim() &&
    item.type === type &&
    (knownCategory(item) ?? category) === category &&
    (knownAccount(item) ?? account) === account;

  const suggestions = enabled ? suggestTitles(history, title).filter((item) => !isApplied(item)) : [];
  return { suggestions, applySuggestion };
}
