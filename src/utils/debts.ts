import type { DebtRow } from "../types";
import { formatShortCurrency, splitAmountIntoInstallments } from "./currency";
import { addMonthsToDateString, parseDateString } from "./dates";

const toCents = (value: number) => Math.round(value * 100) / 100;

/** Quanto ainda falta receber/pagar de uma dívida pendente. É este o valor a cobrar, avisar e somar, não o total. */
export function debtRemaining(debt: Pick<DebtRow, "amount" | "paid_amount">): number {
  return Math.max(0, toCents(debt.amount - (debt.paid_amount ?? 0)));
}

/** Soma do que falta, sem sobra de centavo quebrado. */
export function sumRemaining(debts: Pick<DebtRow, "amount" | "paid_amount">[]): number {
  return toCents(debts.reduce((sum, debt) => sum + debtRemaining(debt), 0));
}

/** O que define o prazo; só as parceladas precisam do valor e do que já foi pago. */
type DueFields = Pick<DebtRow, "due_date"> & Partial<Pick<DebtRow, "amount" | "paid_amount" | "installments">>;

export interface DebtInstallment {
  number: number;
  date: string;
  amount: number;
  /** O que falta desta parcela: 0 = paga. */
  left: number;
}

/** As parcelas de uma dívida (vazio quando é de uma vez). O que já foi pago cobre da primeira para a última. */
export function debtInstallments(debt: DueFields): DebtInstallment[] {
  const { due_date: firstDate, installments: count, amount = 0 } = debt;
  if (!firstDate || !count || count < 2) return [];
  let paid = debt.paid_amount ?? 0;
  return splitAmountIntoInstallments(amount, count).map((value, index) => {
    const covered = Math.min(value, paid);
    paid = toCents(paid - covered);
    return { number: index + 1, date: addMonthsToDateString(firstDate, index), amount: value, left: toCents(value - covered) };
  });
}

export interface DebtDue {
  date: string | null;
  /** Quanto acertar neste vencimento. */
  amount: number;
  /** "Parcela 2 de 3"; null quando a dívida é de uma vez. */
  label: string | null;
}

/** O próximo vencimento: a primeira parcela ainda em aberto ou, sem parcelas, a dívida toda. */
export function debtDue(debt: DueFields): DebtDue {
  const all = debtInstallments(debt);
  const next = all.find(({ left }) => left > 0);
  if (next) return { date: next.date, amount: next.left, label: `Parcela ${next.number} de ${all.length}` };
  return { date: debt.due_date, amount: debtRemaining({ amount: debt.amount ?? 0, paid_amount: debt.paid_amount }), label: null };
}

/** "3x de R$ 200"; sem valor ainda, só "3x". */
export function installmentsLabel(total: number, count: number): string {
  return total > 0 ? `${count}x de ${formatShortCurrency(splitAmountIntoInstallments(total, count)[0])}` : `${count}x`;
}

/** Categoria dos lançamentos que o app cria ao receber ou pagar uma dívida. */
export const DEBT_CATEGORY = "Empréstimos";

/** Acertar uma dívida devolve dinheiro, não é gasto nem renda do mês: fica fora do Orçamento e das médias. */
export function isDebtTransaction(row: { category_id: string }): boolean {
  return (row.category_id || "").trim().toLowerCase() === DEBT_CATEGORY.toLowerCase();
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** "25/12", ou "25/12/2027" quando não é o ano de hoje. */
const shortDate = (date: string, today: Date) => (date.endsWith(`/${today.getFullYear()}`) ? date.slice(0, 5) : date);

function daysUntilDue(dueDate: string, today: Date): number {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return Math.round((parseDateString(dueDate).getTime() - start) / DAY_MS);
}

/** O prazo em palavras: "Era dia 25/12 · atrasada há 3 dias", "Vence hoje", "Até 15/01/2027". */
export function debtStatus(debt: DueFields & Pick<DebtRow, "date">, today: Date): { text: string; isLate: boolean } {
  const due = debtDue(debt);
  if (!due.date) return { text: `Sem data · desde ${shortDate(debt.date, today)}`, isLate: false };
  const days = daysUntilDue(due.date, today);
  const date = shortDate(due.date, today);
  const which = due.label ? `${due.label} · ` : "";
  if (days < 0) return { text: `${which}Era dia ${date} · atrasada há ${-days} ${days === -1 ? "dia" : "dias"}`, isLate: true };
  return { text: which + (days === 0 ? "Vence hoje" : `Até ${date}`), isLate: false };
}

/** Pelo prazo, o mais antigo primeiro (as atrasadas ficam no topo); as sem data no fim, a mais nova antes. */
export function sortDebts<T extends DueFields & Pick<DebtRow, "id">>(debts: T[], today: Date): T[] {
  const order = (debt: T) => {
    const { date } = debtDue(debt);
    return date ? daysUntilDue(date, today) : Infinity;
  };
  return [...debts].sort((a, b) => (order(a) === order(b) ? b.id - a.id : order(a) - order(b)));
}

/** A linha embaixo de "Me devem"/"Eu devo": quantas atrasadas ou quem vence primeiro. */
export function summarizeSide(debts: DebtRow[], type: DebtRow["type"], today: Date): { text: string; isLate: boolean } {
  const side = sortDebts(debts.filter((debt) => debt.type === type), today);
  if (side.length === 0) return { text: "Nada pendente", isLate: false };
  const late = side.filter((debt) => debtStatus(debt, today).isLate).length;
  if (late > 0) return { text: `${late} ${late === 1 ? "atrasada" : "atrasadas"}`, isLate: true };
  const [next] = side;
  const { date } = debtDue(next);
  return { text: date ? `Próxima: ${next.person}, ${date.slice(0, 5)}` : "Sem data marcada", isLate: false };
}

/** "João Silva" → "JS"; "Mãe" → "Mã". */
export function personInitials(person: string): string {
  const words = person.trim().split(/\s+/);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]].map((word) => [...word][0]) : [...words[0]].slice(0, 2);
  return letters.map((letter, index) => (index === 0 || words.length > 1 ? letter.toUpperCase() : letter.toLowerCase())).join("");
}

/** A mensagem pronta para lembrar quem te deve. */
export function debtReminder(debt: DebtRow, today: Date): string {
  const { date, amount, label } = debtDue(debt);
  const what = [label?.toLowerCase(), debt.description].filter(Boolean).map((part) => `${part}, `).join("");
  const value = formatShortCurrency(amount);
  const days = date ? daysUntilDue(date, today) : null;
  const when =
    days === null || !date
      ? ""
      : days === 0
        ? ", que vence hoje"
        : `, que ${days < 0 ? "venceu" : "vence"} dia ${date.slice(0, 5)}`;
  return `Oi, ${debt.person}! Passando pra lembrar: ${what}${value}${when}. Valeu!`;
}

/** Quem já apareceu nas dívidas, sem repetir e das mais novas para as antigas, para escolher com um toque. */
export function recentPeople(debts: Pick<DebtRow, "id" | "person">[], limit = 4): string[] {
  const people = new Map<string, string>();
  for (const { person } of [...debts].sort((a, b) => b.id - a.id)) {
    const name = person.trim();
    if (name && !people.has(name.toLowerCase())) people.set(name.toLowerCase(), name);
  }
  return [...people.values()].slice(0, limit);
}
