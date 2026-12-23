import type { DebtRow } from "../../types";
import { formatCurrency } from "../../utils/currency";
import { AccountChoiceModal } from "../forms/AccountChoiceModal";

interface SettleDebtModalProps {
  debt: DebtRow | null;
  onCancel: () => void;
  onConfirm: (account: string) => void;
}

/** Escolhe em qual conta a quitação entra (recebimento ou pagamento), antes de confirmar. */
export function SettleDebtModal({ debt, onCancel, onConfirm }: SettleDebtModalProps) {
  if (!debt) return null;
  const isLent = debt.type === "lent";

  return (
    <AccountChoiceModal
      key={debt.id}
      title={isLent ? "Confirmar recebimento" : "Confirmar pagamento"}
      message={`${isLent ? "Receber de" : "Pagar a"} ${debt.person}: ${formatCurrency(debt.amount)}`}
      confirmLabel="Confirmar"
      highlight
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
