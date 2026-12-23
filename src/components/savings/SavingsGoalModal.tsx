import { useState } from "react";
import type { SavingsGoalRow } from "../../types";
import { AppButton } from "../common/AppButton";
import { TopFormSheet } from "../forms/TopFormSheet";
import { DateField } from "../forms/DateField";
import { FormError, FormField } from "../forms/FormField";

interface SavingsGoalModalProps {
  visible: boolean;
  /** Meta a editar: o formulário abre preenchido com ela. Sem meta, é o formulário de criar. */
  goal?: SavingsGoalRow | null;
  onClose: () => void;
  onSave: (data: {
    name: string;
    targetAmount: number;
    savedAmount: number;
    deadline: string | null;
  }) => void;
  formatCurrency: (val: string) => string;
}

const toNumber = (value: string) =>
  Number(value.replace(/\./g, "").replace(",", "."));

export function SavingsGoalModal({
  visible,
  goal = null,
  onClose,
  onSave,
  formatCurrency,
}: SavingsGoalModalProps) {
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("");
  const [deadline, setDeadline] = useState("");
  const [error, setError] = useState<string | null>(null);

  const isEditing = goal !== null;
  const toField = (amount: number) => formatCurrency(String(Math.round(amount * 100)));

  // Prepara o formulário quando o modal abre (durante a renderização, sem setState no effect):
  // vazio para criar, preenchido com a meta para editar.
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setName(goal?.name ?? "");
      setTarget(goal ? toField(goal.target_amount) : "");
      setSaved(goal && goal.saved_amount > 0 ? toField(goal.saved_amount) : "");
      setDeadline(goal?.deadline ?? "");
      setError(null);
    }
  }

  const handleSave = () => {
    const targetAmount = toNumber(target);
    const savedAmount = saved ? toNumber(saved) : 0;

    if (!name.trim() || isNaN(targetAmount) || targetAmount <= 0) {
      setError("Preencha o nome da meta e o valor que você quer juntar.");
      return;
    }
    if (isNaN(savedAmount) || savedAmount < 0) {
      setError("O valor já guardado não pode ser negativo.");
      return;
    }

    onSave({
      name: name.trim(),
      targetAmount,
      savedAmount,
      deadline: deadline || null,
    });
  };

  return (
    <TopFormSheet
      visible={visible}
      onClose={onClose}
      title={isEditing ? "Editar meta de economia" : "Nova meta de economia"}
    >
      <FormField
        label="Nome da meta"
        value={name}
        onChangeText={setName}
        placeholder="Ex: Viagem, Reserva de emergência"
      />

      <FormField
        label="Quanto quer juntar (R$)"
        keyboardType="numeric"
        value={target}
        onChangeText={(text) => setTarget(formatCurrency(text))}
        accessibilityLabel="Valor da meta"
        placeholder="R$ 0,00"
      />

      <FormField
        label={isEditing ? "Quanto já está guardado (R$)" : "Já tem guardado? (opcional)"}
        keyboardType="numeric"
        value={saved}
        onChangeText={(text) => setSaved(formatCurrency(text))}
        accessibilityLabel="Valor já guardado"
        placeholder="R$ 0,00"
      />

      <DateField
        label="Até quando? (opcional)"
        name="Prazo"
        value={deadline}
        onChange={setDeadline}
        optional
        style={{ marginBottom: 20 }}
      />

      <FormError message={error} />

      <AppButton label={isEditing ? "Salvar alterações" : "Criar meta"} onPress={handleSave} />
    </TopFormSheet>
  );
}
