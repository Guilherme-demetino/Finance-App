import type { DisplayTransaction } from "../../types";
import { formatDateToString, MONTH_NAMES, parseDateString } from "../dates";

/** Um dia do Histórico: o rótulo ("Hoje", "Ontem", "Sex, 11 de dezembro"), o saldo do dia e as transações. */
export interface DayGroup {
  date: string;
  label: string;
  /** Entradas menos saídas do dia; transferências entre contas não contam (não são receita nem despesa). */
  total: number;
  items: DisplayTransaction[];
}

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** "Hoje", "Ontem", "Sex, 11 de dezembro" ou, em outro ano, "Qui, 11 de dezembro de 2025". */
export function dayLabel(date: string, today: Date): string {
  if (date === formatDateToString(today)) return "Hoje";
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date === formatDateToString(yesterday)) return "Ontem";

  const parsed = parseDateString(date);
  const label = `${WEEKDAYS[parsed.getDay()]}, ${parsed.getDate()} de ${MONTH_NAMES[parsed.getMonth()].toLowerCase()}`;
  return parsed.getFullYear() === today.getFullYear() ? label : `${label} de ${parsed.getFullYear()}`;
}

/**
 * Agrupa uma lista já ordenada por dia, na ordem em que os dias aparecem (então serve tanto
 * para "mais recente" quanto para "mais antigo"). Não reordena nada dentro do dia.
 */
export function groupByDay(items: DisplayTransaction[], today: Date): DayGroup[] {
  const groups: DayGroup[] = [];
  const byDate = new Map<string, DayGroup>();

  for (const item of items) {
    let group = byDate.get(item.date);
    if (!group) {
      group = { date: item.date, label: dayLabel(item.date, today), total: 0, items: [] };
      byDate.set(item.date, group);
      groups.push(group);
    }
    group.items.push(item);
    if (!item.transferGroupId) group.total += item.type === "income" ? item.amount : -item.amount;
  }

  // Soma de centavos em ponto flutuante: arredonda para não sobrar 0,0000001.
  for (const group of groups) group.total = Math.round(group.total * 100) / 100;
  return groups;
}

/** Para pouco espaço: "Hoje", "Ontem", "15/12" ou, em outro ano, "15/12/2025". */
export function shortDay(date: string, today: Date): string {
  const label = dayLabel(date, today);
  if (label === "Hoje" || label === "Ontem") return label;
  return date.endsWith(`/${today.getFullYear()}`) ? date.slice(0, 5) : date;
}
