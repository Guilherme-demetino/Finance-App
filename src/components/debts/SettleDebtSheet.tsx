import type { DebtRow } from "../../types";
import { formatShortCurrency } from "../../utils/currency";
import { debtRemaining } from "../../utils/debts";
import { AmountSheet } from "../forms/AmountSheet";

interface SettleDebtSheetProps {
  debt: DebtRow;
  /** Conta já escolhida no cartão da dívida. */
  account: string;
  onClose: () => void;
  onConfirm: (amount: number) => void;
}

/** "Outro valor": quanto foi pago agora, com o teclado do app. Montado só enquanto está aberto. */
export function SettleDebtSheet({ debt, account, onClose, onConfirm }: SettleDebtSheetProps) {
  const isLent = debt.type === "lent";
  const remaining = debtRemaining(debt);
  return (
    <AmountSheet
      title={isLent ? `Quanto ${debt.person} te pagou?` : `Quanto você pagou a ${debt.person}?`}
      hint={(value) => {
        const left = debtRemaining({ amount: remaining, paid_amount: value });
        const where = `${isLent ? "entra em" : "sai de"} ${account}`;
        if (value <= 0) return `Falta ${formatShortCurrency(remaining)} · ${where}`;
        return left > 0 ? `Ainda vai faltar ${formatShortCurrency(left)} · ${where}` : `Quita a dívida · ${where}`;
      }}
      problem={(value) => (value > remaining ? `Passa do que falta (${formatShortCurrency(remaining)})` : null)}
      action={isLent ? "Recebi" : "Paguei"}
      actionLabel={isLent ? "Confirmar recebimento" : "Confirmar pagamento"}
      onSave={onConfirm}
      onClose={onClose}
    />
  );
}
