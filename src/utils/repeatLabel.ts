import { formatCurrency, splitAmountIntoInstallments } from "./currency";

/** Quantidades prontas para parcelar ou repetir; parcelas também aceitam outro número, até 99. */
export const REPEAT_COUNTS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24];

export interface RepeatChoice {
  isRecurring: boolean;
  recurringMonths: number;
  installmentCount: number;
}

/** "3x de R$ 400,00" ou "Todo mês, por 12 meses"; null quando é uma vez só. Sem valor ainda, só "3x". */
export function repeatLabel({ isRecurring, recurringMonths, installmentCount }: RepeatChoice, value: number): string | null {
  if (isRecurring) return `Todo mês, por ${recurringMonths} meses`;
  if (installmentCount <= 1) return null;
  if (value <= 0) return `${installmentCount}x`;
  return `${installmentCount}x de ${formatCurrency(splitAmountIntoInstallments(value, installmentCount)[0])}`;
}

/** O texto do botão: diz o que vai ser lançado de verdade. */
export function saveLabel(choice: RepeatChoice, value: number): string {
  if (choice.isRecurring) return `Salvar ${formatCurrency(value)} por ${choice.recurringMonths} meses`;
  return `Salvar ${repeatLabel(choice, value) ?? formatCurrency(value)}`;
}
