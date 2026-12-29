import type { DebtRow } from "../types";
import { formatShortCurrency } from "./currency";
import { parseDateString } from "./dates";

const toCents = (value: number) => Math.round(value * 100) / 100;

/** Quanto ainda falta receber/pagar de uma dívida pendente. É este o valor a cobrar, avisar e somar, não o total. */
export function debtRemaining(debt: Pick<DebtRow, "amount" | "paid_amount">): number {
  return Math.max(0, toCents(debt.amount - (debt.paid_amount ?? 0)));
}

/** Soma do que falta, sem sobra de centavo quebrado. */
export function sumRemaining(debts: Pick<DebtRow, "amount" | "paid_amount">[]): number {
  return toCents(debts.reduce((sum, debt) => sum + debtRemaining(debt), 0));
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
export function debtStatus(debt: Pick<DebtRow, "due_date" | "date">, today: Date): { text: string; isLate: boolean } {
  if (!debt.due_date) return { text: `Sem data · desde ${shortDate(debt.date, today)}`, isLate: false };
  const days = daysUntilDue(debt.due_date, today);
  const date = shortDate(debt.due_date, today);
  if (days < 0) return { text: `Era dia ${date} · atrasada há ${-days} ${days === -1 ? "dia" : "dias"}`, isLate: true };
  return { text: days === 0 ? "Vence hoje" : `Até ${date}`, isLate: false };
}

/** Pelo prazo, o mais antigo primeiro (as atrasadas ficam no topo); as sem data no fim, a mais nova antes. */
export function sortDebts<T extends Pick<DebtRow, "id" | "due_date">>(debts: T[], today: Date): T[] {
  const order = (debt: T) => (debt.due_date ? daysUntilDue(debt.due_date, today) : Infinity);
  return [...debts].sort((a, b) => (order(a) === order(b) ? b.id - a.id : order(a) - order(b)));
}

/** A linha embaixo de "Me devem"/"Eu devo": quantas atrasadas ou quem vence primeiro. */
export function summarizeSide(debts: DebtRow[], type: DebtRow["type"], today: Date): { text: string; isLate: boolean } {
  const side = sortDebts(debts.filter((debt) => debt.type === type), today);
  if (side.length === 0) return { text: "Nada pendente", isLate: false };
  const late = side.filter((debt) => debtStatus(debt, today).isLate).length;
  if (late > 0) return { text: `${late} ${late === 1 ? "atrasada" : "atrasadas"}`, isLate: true };
  const [next] = side;
  return { text: next.due_date ? `Próxima: ${next.person}, ${next.due_date.slice(0, 5)}` : "Sem data marcada", isLate: false };
}

/** "João Silva" → "JS"; "Mãe" → "Mã". */
export function personInitials(person: string): string {
  const words = person.trim().split(/\s+/);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]].map((word) => [...word][0]) : [...words[0]].slice(0, 2);
  return letters.map((letter, index) => (index === 0 || words.length > 1 ? letter.toUpperCase() : letter.toLowerCase())).join("");
}

/** A mensagem pronta para lembrar quem te deve. */
export function debtReminder(debt: DebtRow, today: Date): string {
  const what = debt.description ? `${debt.description}, ` : "";
  const value = formatShortCurrency(debtRemaining(debt));
  const days = debt.due_date ? daysUntilDue(debt.due_date, today) : null;
  const when =
    days === null || !debt.due_date
      ? ""
      : days === 0
        ? ", que vence hoje"
        : `, que ${days < 0 ? "venceu" : "vence"} dia ${debt.due_date.slice(0, 5)}`;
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
