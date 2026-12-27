import { useEffect, useState } from "react";

import { getTitleHistory } from "../database/transactions";
import { logError } from "../utils/logger";
import type { TitleHistoryRow } from "../utils/titleSuggestions";

/** Os títulos já lançados, relidos toda vez que o formulário abre. Sem eles, o formulário só não sugere nada. */
export function useTitleHistory(visible: boolean): TitleHistoryRow[] {
  const [history, setHistory] = useState<TitleHistoryRow[]>([]);
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    getTitleHistory()
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch((error) => logError("Erro ao buscar títulos já usados:", error));
    return () => {
      cancelled = true;
    };
  }, [visible]);
  return history;
}
