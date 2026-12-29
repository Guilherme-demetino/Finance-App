import { useEffect, useState } from "react";

import { getCategoryUsage } from "../database/transactions";
import type { CategoryUsageRow } from "../utils/categoryChoices";
import { logError } from "../utils/logger";

/** As categorias mais usadas, lidas ao abrir o lançamento rápido. `null` enquanto carrega; se falhar, valem as padrão. */
export function useCategoryUsage(): CategoryUsageRow[] | null {
  const [usage, setUsage] = useState<CategoryUsageRow[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    getCategoryUsage()
      .catch((error) => {
        logError("Erro ao buscar as categorias mais usadas:", error);
        return [];
      })
      .then((rows) => {
        if (!cancelled) setUsage(rows);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return usage;
}
