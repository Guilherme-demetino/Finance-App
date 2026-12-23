import { useState } from "react";
import type { DebtType } from "../../types";
import { AppButton } from "../common/AppButton";
import { TopFormSheet } from "../forms/TopFormSheet";
import { useTheme } from "../../theme";
import { ChoiceTabs } from "../forms/ChoiceTabs";
import { DateField } from "../forms/DateField";
import { FormField } from "../forms/FormField";

interface DebtModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (data: {
    person: string;
    amount: number;
    type: DebtType;
    description: string | null;
    dueDate: string | null;
  }) => void;
  formatCurrency: (val: string) => string;
}

export function DebtModal({
  visible,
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

  // Reseta o formulário quando o modal abre (durante a renderização, sem setState no effect).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setType("lent");
      setPerson("");
      setAmount("");
      setDescription("");
      setDueDate("");
    }
  }

  const handleSave = () => {
    const safePerson = person.trim();
    const numericValue = Number(amount.replace(/\./g, "").replace(",", "."));
    if (!safePerson || isNaN(numericValue) || numericValue <= 0) return;

    onSave({
      person: safePerson,
      amount: numericValue,
      type,
      description: description.trim() || null,
      dueDate: dueDate || null,
    });
  };

  return (
    <TopFormSheet visible={visible} onClose={onClose} title="Nova dívida ou empréstimo">
      <ChoiceTabs
        value={type}
        onSelect={setType}
        options={[
          { key: "lent", label: "Emprestei\n(a receber)", color: colors.income },
          { key: "borrowed", label: "Peguei emprestado\n(a pagar)", color: colors.expense },
        ]}
      />

      <FormField
        label={type === "lent" ? "Pra quem você emprestou?" : "De quem você pegou emprestado?"}
        value={person}
        onChangeText={setPerson}
        placeholder="Ex: João"
      />

      <FormField
        label="Valor (R$)"
        keyboardType="numeric"
        value={amount}
        onChangeText={(text) => setAmount(formatCurrency(text))}
        placeholder="R$ 0,00"
      />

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

      <AppButton label="Salvar" onPress={handleSave} />
    </TopFormSheet>
  );
}
