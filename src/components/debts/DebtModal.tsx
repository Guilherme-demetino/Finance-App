import { useState } from "react";
import type { DebtRow, DebtType } from "../../types";
import { formatCurrency as displayCurrency, parseCurrencyInput, toCurrencyInput } from "../../utils/currency";
import { AppButton } from "../common/AppButton";
import { TopFormSheet } from "../forms/TopFormSheet";
import { useTheme } from "../../theme";
import { ChoiceTabs } from "../forms/ChoiceTabs";
import { DateField } from "../forms/DateField";
import { FormError, FormField } from "../forms/FormField";

interface DebtModalProps {
  visible: boolean;
  /** Dívida a corrigir; sem ela, o formulário cria uma nova. */
  debt?: DebtRow | null;
  onClose: () => void;
  onSave: (data: {
    person: string;
    amount: number;
    type: DebtType;
    description: string | null;
    dueDate: string | null;
    /** Já recebido/pago em partes (0 numa dívida nova). */
    paidAmount: number;
  }) => void;
  formatCurrency: (val: string) => string;
}

export function DebtModal({
  visible,
  debt = null,
  onClose,
  onSave,
  formatCurrency,
}: DebtModalProps) {
  const { colors } = useTheme();
  const [type, setType] = useState<DebtType>("lent");
  const [person, setPerson] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [paid, setPaid] = useState("");
  const [error, setError] = useState<string | null>(null);
  const hasPayments = (debt?.paid_amount ?? 0) > 0;

  // Reseta o formulário quando o modal abre (durante a renderização, sem setState no effect).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setType(debt?.type ?? "lent");
      setPerson(debt?.person ?? "");
      setAmount(debt ? toCurrencyInput(debt.amount) : "");
      setDescription(debt?.description ?? "");
      setDueDate(debt?.due_date ?? "");
      setPaid(debt?.paid_amount ? toCurrencyInput(debt.paid_amount) : "");
      setError(null);
    }
  }

  const handleSave = () => {
    const safePerson = person.trim();
    const numericValue = parseCurrencyInput(amount) ?? 0;
    const paidAmount = parseCurrencyInput(paid) ?? 0;
    if (!safePerson || numericValue <= 0) {
      setError("Preencha a pessoa e o valor.");
      return;
    }
    if (paidAmount >= numericValue) {
      setError(`O valor total precisa ser maior que o que já foi ${type === "lent" ? "recebido" : "pago"} (${displayCurrency(paidAmount)}).`);
      return;
    }

    onSave({
      person: safePerson,
      amount: numericValue,
      type,
      description: description.trim() || null,
      dueDate: dueDate || null,
      paidAmount,
    });
  };

  return (
    <TopFormSheet visible={visible} onClose={onClose} title={debt ? "Editar dívida" : "Nova dívida ou empréstimo"}>
      {/* Com pagamentos já lançados no saldo, trocar o sentido deixaria os lançamentos errados. */}
      {hasPayments ? null : (
        <ChoiceTabs
          value={type}
          onSelect={setType}
          options={[
            { key: "lent", label: "Emprestei\n(a receber)", color: colors.income },
            { key: "borrowed", label: "Peguei emprestado\n(a pagar)", color: colors.expense },
          ]}
        />
      )}

      <FormField
        label={type === "lent" ? "Pra quem você emprestou?" : "De quem você pegou emprestado?"}
        value={person}
        onChangeText={setPerson}
        placeholder="Ex: João"
      />

      <FormField
        label={hasPayments ? "Valor total (R$)" : "Valor (R$)"}
        keyboardType="numeric"
        value={amount}
        onChangeText={(text) => setAmount(formatCurrency(text))}
        placeholder="R$ 0,00"
      />

      {hasPayments ? (
        <FormField
          label={type === "lent" ? "Já recebido (R$)" : "Já pago (R$)"}
          hint="Mude só para corrigir: não altera o seu saldo nem o Histórico."
          keyboardType="numeric"
          value={paid}
          onChangeText={(text) => setPaid(formatCurrency(text))}
          placeholder="0,00"
        />
      ) : null}

      <DateField
        label={type === "lent" ? "Dia para receber (opcional)" : "Dia para pagar (opcional)"}
        name={type === "lent" ? "Dia para receber" : "Dia para pagar"}
        value={dueDate}
        onChange={setDueDate}
        accentColor={type === "lent" ? colors.income : colors.expense}
        optional
      />

      <FormField
        label="Observação (opcional)"
        value={description}
        onChangeText={setDescription}
        placeholder="Ex: Almoço de sexta"
        style={{ marginBottom: 24 }}
      />

      <FormError message={error} />
      <AppButton label={debt ? "Salvar alterações" : "Salvar"} onPress={handleSave} />
    </TopFormSheet>
  );
}
