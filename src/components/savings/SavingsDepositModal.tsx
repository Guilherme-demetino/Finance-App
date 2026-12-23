import { useState } from "react";
import type { SavingsGoalRow } from "../../types";
import { formatCurrency as formatCurrencyDisplay } from "../../utils/currency";
import { AppButton } from "../common/AppButton";
import { TopFormSheet } from "../forms/TopFormSheet";
import { Text, useTheme } from "../../theme";
import { ChoiceTabs } from "../forms/ChoiceTabs";
import { FormError, FormField } from "../forms/FormField";

interface SavingsDepositModalProps {
  goal: SavingsGoalRow | null;
  onClose: () => void;
  onConfirm: (goal: SavingsGoalRow, delta: number) => void;
  formatCurrency: (val: string) => string;
}

type Mode = "deposit" | "withdraw";

export function SavingsDepositModal({
  goal,
  onClose,
  onConfirm,
  formatCurrency,
}: SavingsDepositModalProps) {
  const { colors } = useTheme();
  const [mode, setMode] = useState<Mode>("deposit");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Reseta o formulário quando uma meta é selecionada (durante a renderização, sem setState no effect).
  const [prevGoal, setPrevGoal] = useState<typeof goal | undefined>(undefined);
  if (goal !== prevGoal) {
    setPrevGoal(goal);
    if (goal) {
      setMode("deposit");
      setAmount("");
      setError(null);
    }
  }

  const handleSave = () => {
    if (!goal) return;
    const value = Number(amount.replace(/\./g, "").replace(",", "."));
    if (isNaN(value) || value <= 0) {
      setError("Informe um valor maior que zero.");
      return;
    }
    if (mode === "withdraw" && value > goal.saved_amount) {
      setError(
        `Você só tem ${formatCurrencyDisplay(goal.saved_amount)} guardado nessa meta.`,
      );
      return;
    }
    onConfirm(goal, mode === "deposit" ? value : -value);
  };

  const accent = mode === "deposit" ? colors.income : colors.expense;

  return (
    <TopFormSheet
      visible={goal !== null}
      onClose={onClose}
      title={goal ? goal.name : ""}
    >
      {goal ? (
        <Text
          style={{
            color: colors.textSecondary,
            fontSize: 13,
            marginTop: -12,
            marginBottom: 20,
          }}
        >
          Guardado: {formatCurrencyDisplay(goal.saved_amount)} de{" "}
          {formatCurrencyDisplay(goal.target_amount)}
        </Text>
      ) : null}

      <ChoiceTabs
        value={mode}
        onSelect={(next) => {
          setMode(next);
          setError(null);
        }}
        options={[
          { key: "deposit", label: "Guardar", color: colors.income },
          { key: "withdraw", label: "Retirar", color: colors.expense },
        ]}
      />

      <FormField
        label="Valor (R$)"
        keyboardType="numeric"
        value={amount}
        onChangeText={(text) => setAmount(formatCurrency(text))}
        placeholder="R$ 0,00"
        style={{ marginBottom: 20 }}
      />

      <FormError message={error} />

      <AppButton label={mode === "deposit" ? "Guardar valor" : "Retirar valor"} color={accent} onPress={handleSave} />
    </TopFormSheet>
  );
}
