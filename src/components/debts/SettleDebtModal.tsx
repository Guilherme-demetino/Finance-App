import { useState } from "react";

import type { DebtRow } from "../../types";
import { formatCurrency, formatCurrencyInput, parseCurrencyInput, toCurrencyInput } from "../../utils/currency";
import { debtRemaining } from "../../utils/debts";
import { AccountChoiceModal } from "../forms/AccountChoiceModal";
import { FormError, FormField } from "../forms/FormField";

interface SettleDebtModalProps {
  debt: DebtRow | null;
  onCancel: () => void;
  onConfirm: (account: string, amount: number) => void;
}

/** Quanto foi pago agora e em qual conta entra. Começa com tudo o que falta; um valor menor registra só uma parte. */
export function SettleDebtModal({ debt, onCancel, onConfirm }: SettleDebtModalProps) {
  if (!debt) return null;
  return <SettleDebtForm key={debt.id} debt={debt} onCancel={onCancel} onConfirm={onConfirm} />;
}

function SettleDebtForm({ debt, onCancel, onConfirm }: SettleDebtModalProps & { debt: DebtRow }) {
  const isLent = debt.type === "lent";
  const remaining = debtRemaining(debt);
  const [amount, setAmount] = useState(() => toCurrencyInput(remaining));
  const [error, setError] = useState<string | null>(null);
  const value = parseCurrencyInput(amount) ?? 0;
  const left = debtRemaining({ amount: remaining, paid_amount: value });

  const confirm = (account: string) => {
    if (value <= 0) return setError("Informe o valor.");
    if (value > remaining) return setError(`O valor passa do que falta (${formatCurrency(remaining)}).`);
    onConfirm(account, value);
  };

  return (
    <AccountChoiceModal
      title={isLent ? "Confirmar recebimento" : "Confirmar pagamento"}
      message={`${isLent ? "Receber de" : "Pagar a"} ${debt.person}: ${formatCurrency(remaining)}`}
      confirmLabel="Confirmar"
      highlight
      onCancel={onCancel}
      onConfirm={confirm}
    >
      <FormField
        label={isLent ? "Quanto você recebeu? (R$)" : "Quanto você pagou? (R$)"}
        hint={value > 0 && left > 0 ? `Ainda vão faltar ${formatCurrency(left)}.` : "Para acertar só uma parte, mude o valor."}
        keyboardType="numeric"
        value={amount}
        onChangeText={(text) => {
          setAmount(formatCurrencyInput(text));
          setError(null);
        }}
        placeholder="0,00"
      />
      <FormError message={error} />
    </AccountChoiceModal>
  );
}
