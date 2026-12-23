import { useState } from "react";
import { createTransfer } from "../database/transfers";
import { useAccounts } from "../hooks/useAccounts";
import { formatCurrencyInput, parseCurrencyInput } from "../utils/currency";
import { formatDateToString } from "../utils/dates";
import { AppButton } from "./common/AppButton";
import { AccountPicker } from "./forms/AccountPicker";
import { DateField } from "./forms/DateField";
import { FormError, FormField } from "./forms/FormField";
import { ModalFormCard } from "./forms/ModalFormCard";

interface TransferModalProps {
  visible: boolean;
  onClose: () => void;
  /** Chamado depois de gravar a transferência com sucesso. */
  onDone: () => void;
}

/** Move dinheiro entre duas contas: vira uma saída numa e uma entrada na outra, sem contar como receita ou despesa. */
export function TransferModal({ visible, onClose, onDone }: TransferModalProps) {
  const { options, refresh } = useAccounts();
  const [amountText, setAmountText] = useState("");
  const [date, setDate] = useState(() => formatDateToString(new Date()));
  const [fromAccount, setFromAccount] = useState<string | null>(null);
  const [toAccount, setToAccount] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Reseta o formulário toda vez que o modal abre (durante a renderização, sem setState no effect).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setAmountText("");
      setDate(formatDateToString(new Date()));
      setFromAccount(null);
      setToAccount(null);
      setError(null);
      setIsSaving(false);
    }
  }

  if (!visible) return null;

  const amount = parseCurrencyInput(amountText);

  const handleSave = async () => {
    if (!amount || amount <= 0) {
      setError("Insira um valor válido.");
      return;
    }
    if (!fromAccount || !toAccount) {
      setError("Escolha a conta de origem e a de destino.");
      return;
    }
    if (fromAccount === toAccount) {
      setError("A origem e o destino não podem ser a mesma conta.");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await createTransfer({ amount, date, fromAccount, toAccount });
      onDone();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ModalFormCard visible={visible} onClose={onClose} title="Transferir entre contas">
      <FormField
        label="Valor (R$)"
        keyboardType="numeric"
        value={amountText}
        onChangeText={(text) => setAmountText(formatCurrencyInput(text))}
        placeholder="0,00"
        inputStyle={{ fontSize: 18 }}
        style={{ marginBottom: 20 }}
      />

      <DateField label="Data" value={date} onChange={setDate} style={{ marginBottom: 20 }} />

      <AccountPicker
        label="De"
        options={options}
        selected={fromAccount}
        onSelect={setFromAccount}
        onCreated={refresh}
        style={{ marginBottom: 20 }}
      />

      <AccountPicker
        label="Para"
        options={options}
        selected={toAccount}
        onSelect={setToAccount}
        onCreated={refresh}
        style={{ marginBottom: 20 }}
      />

      <FormError message={error} />

      <AppButton label="Transferir" onPress={handleSave} disabled={isSaving} />
    </ModalFormCard>
  );
}
