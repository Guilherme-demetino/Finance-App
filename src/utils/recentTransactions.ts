import type { DisplayTransaction } from "../types";
import { isUntilToday, parseDateString } from "./dates";

/** Os últimos lançamentos que já aconteceram, do mais novo para o mais antigo (parcela futura não é "último"). */
export function latestTransactions(items: DisplayTransaction[], today: Date, limit = 3): DisplayTransaction[] {
  return items
    .filter((item) => isUntilToday(item.date, today))
    .sort((a, b) => parseDateString(b.date).getTime() - parseDateString(a.date).getTime() || Number(b.id) - Number(a.id))
    .slice(0, limit);
}
