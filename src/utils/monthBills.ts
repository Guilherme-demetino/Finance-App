import type { TransactionRow, TransactionType } from "../types";
import { formatDateToString, isUntilToday, MONTH_NAMES, parseDateString } from "./dates";

/** Uma despesa ou receita do mês, com o dia em que vence/entra e se já foi concluída. */
export interface MonthBill {
  id: number;
  name: string;
  category: string;
  type: TransactionType;
  amount: number;
  date: string; // DD/MM/AAAA
  day: number;
  paid: boolean;
}

export type BillFilter = "all" | "pending" | "done";
export type BillTypeFilter = "all" | TransactionType;
export type BillStatus = "done" | "late" | "today" | "upcoming";

/** Já paga/recebida. Linha ainda sem a marca vale pela data, como na migração do banco. */
export function isPaid(row: Pick<TransactionRow, "paid" | "date">, today: Date = new Date()): boolean {
  return row.paid == null ? isUntilToday(row.date, today) : row.paid === 1;
}

/**
 * As contas do mês a partir das transações dele, por dia. Ficam de fora a transferência entre contas (não é
 * receita nem despesa) e a compra no cartão (já passou no cartão; o que se paga é a fatura).
 */
export function toMonthBills(transactions: TransactionRow[], today: Date = new Date()): MonthBill[] {
  return transactions
    .filter((row) => !row.transfer_group_id && !row.is_card_purchase)
    .map((row) => ({
      id: row.id,
      name: row.description?.trim() || "Sem título",
      category: row.category_id,
      type: row.type,
      amount: row.amount,
      date: row.date,
      day: parseDateString(row.date).getDate(),
      paid: isPaid(row, today),
    }))
    .sort((a, b) => a.day - b.day || a.id - b.id);
}

export interface BillsSummary {
  received: number;
  toReceive: number;
  paid: number;
  toPay: number;
  /** Recebido menos pago. */
  balanceNow: number;
  /** Tudo o que entra no mês menos tudo o que sai. */
  forecast: number;
  lateCount: number;
  pendingCount: number;
}

// Somas de centavos quebrados deixam sobras (e até "-0"): arredonda para o centavo.
const toCents = (value: number) => Math.round(value * 100) / 100 || 0;

export function summarizeBills(bills: MonthBill[], today: Date): BillsSummary {
  const sum = (type: TransactionType, paid: boolean) =>
    toCents(bills.filter((bill) => bill.type === type && bill.paid === paid).reduce((total, bill) => total + bill.amount, 0));
  const received = sum("income", true);
  const toReceive = sum("income", false);
  const paid = sum("expense", true);
  const toPay = sum("expense", false);
  return {
    received,
    toReceive,
    paid,
    toPay,
    balanceNow: toCents(received - paid),
    forecast: toCents(received + toReceive - paid - toPay),
    lateCount: bills.filter((bill) => billStatus(bill, today) === "late").length,
    pendingCount: bills.filter((bill) => !bill.paid).length,
  };
}

/** Dias de hoje até a data (negativo = já passou). */
function daysUntil(date: string, today: Date): number {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return Math.round((parseDateString(date).getTime() - start) / 86_400_000);
}

export function billStatus(bill: MonthBill, today: Date): BillStatus {
  if (bill.paid) return "done";
  const days = daysUntil(bill.date, today);
  if (days < 0) return "late";
  return days === 0 ? "today" : "upcoming";
}

const countDays = (days: number) => `${days} ${days === 1 ? "dia" : "dias"}`;

/** A linha embaixo do nome: "Pago · Casa", "Atrasada há 5 dias", "Vence hoje", "Entra em 5 dias · Trabalho". */
export function describeBill(bill: MonthBill, today: Date): string {
  const isIncome = bill.type === "income";
  const days = daysUntil(bill.date, today);
  const withCategory = (text: string) => (bill.category ? `${text} · ${bill.category}` : text);
  switch (billStatus(bill, today)) {
    case "done":
      return withCategory(isIncome ? "Recebido" : "Pago");
    case "late":
      return isIncome ? `Não entrou · era dia ${bill.day}` : `Atrasada há ${countDays(-days)}`;
    case "today":
      return isIncome ? "Entra hoje" : "Vence hoje";
    case "upcoming":
      return withCategory(`${isIncome ? "Entra" : "Vence"} em ${countDays(days)}`);
  }
}

export function filterBills(bills: MonthBill[], filter: BillFilter): MonthBill[] {
  if (filter === "all") return bills;
  return bills.filter((bill) => bill.paid === (filter === "done"));
}

export function filterBillsByType(bills: MonthBill[], type: BillTypeFilter): MonthBill[] {
  return type === "all" ? bills : bills.filter((bill) => bill.type === type);
}

const WEEKDAYS_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export interface BillDayGroup {
  date: string;
  /** "Hoje · 23/12" ou "05/12 · sáb". */
  label: string;
  isToday: boolean;
  bills: MonthBill[];
}

/** Junta por dia, mantendo a ordem (as contas já vêm ordenadas por toMonthBills). */
export function groupBillsByDay(bills: MonthBill[], today: Date): BillDayGroup[] {
  const todayText = formatDateToString(today);
  const groups: BillDayGroup[] = [];
  for (const bill of bills) {
    const last = groups[groups.length - 1];
    if (last?.date === bill.date) {
      last.bills.push(bill);
      continue;
    }
    const isToday = bill.date === todayText;
    const dayMonth = bill.date.slice(0, 5);
    groups.push({
      date: bill.date,
      label: isToday ? `Hoje · ${dayMonth}` : `${dayMonth} · ${WEEKDAYS_SHORT[parseDateString(bill.date).getDay()]}`,
      isToday,
      bills: [bill],
    });
  }
  return groups;
}

export interface CalendarDay {
  day: number;
  isToday: boolean;
  isPast: boolean;
  hasLate: boolean;
  bills: MonthBill[];
}

/** A grade do mês em semanas de domingo a sábado; null = espaço vazio antes do dia 1 ou depois do último. */
export function buildBillsCalendar(
  bills: MonthBill[],
  monthNumber: string,
  year: string,
  today: Date,
): (CalendarDay | null)[][] {
  const month = Number(monthNumber) - 1;
  const lastDay = new Date(Number(year), month + 1, 0).getDate();
  const cells: (CalendarDay | null)[] = Array.from({ length: new Date(Number(year), month, 1).getDay() }, () => null);
  for (let day = 1; day <= lastDay; day++) {
    const days = daysUntil(formatDateToString(new Date(Number(year), month, day)), today);
    const ofDay = bills.filter((bill) => bill.day === day);
    cells.push({
      day,
      isToday: days === 0,
      isPast: days < 0,
      hasLate: ofDay.some((bill) => billStatus(bill, today) === "late"),
      bills: ofDay,
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

/** "Hoje · 23 de dezembro, quarta". */
export function describeDay(day: number, monthNumber: string, year: string, today: Date): string {
  const date = new Date(Number(year), Number(monthNumber) - 1, day);
  const isToday = formatDateToString(date) === formatDateToString(today);
  return `${isToday ? "Hoje · " : ""}${day} de ${MONTH_NAMES[date.getMonth()].toLowerCase()}, ${WEEKDAYS[date.getDay()]}`;
}

/** O mês vizinho (delta -1 ou 1), ou null quando o ano sai da lista de anos do app. */
export function shiftMonth(
  monthName: string,
  year: string,
  delta: 1 | -1,
  years: string[],
): { month: string; year: string } | null {
  const total = Number(year) * 12 + MONTH_NAMES.indexOf(monthName) + delta;
  const nextYear = String(Math.floor(total / 12));
  return years.includes(nextYear) ? { month: MONTH_NAMES[total % 12], year: nextYear } : null;
}
