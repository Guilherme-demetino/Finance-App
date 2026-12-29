import { useState } from "react";
import { View } from "react-native";

import { useTheme } from "../../theme";
import type { SavingsGoalRow } from "../../types";
import { formatShortCurrency } from "../../utils/currency";
import { hasTarget } from "../../utils/savings/savings";
import { AmountSheet } from "../forms/AmountSheet";
import { ChoiceTabs } from "../forms/ChoiceTabs";

interface SavingsDepositModalProps {
  goal: SavingsGoalRow | null;
  onClose: () => void;
  onConfirm: (goal: SavingsGoalRow, delta: number) => void;
}

/** Guardar ou retirar dinheiro de uma meta de economia. */
export function SavingsDepositModal({ goal, onClose, onConfirm }: SavingsDepositModalProps) {
  return goal ? <DepositSheet key={goal.id} goal={goal} onClose={onClose} onConfirm={onConfirm} /> : null;
}

function DepositSheet({ goal, onClose, onConfirm }: SavingsDepositModalProps & { goal: SavingsGoalRow }) {
  const { colors } = useTheme();
  const [mode, setMode] = useState<"deposit" | "withdraw">("deposit");
  const isWithdrawal = mode === "withdraw";
  const saved = goal.saved_amount;
  const ofTarget = hasTarget(goal) ? ` de ${formatShortCurrency(goal.target_amount)}` : "";

  return (
    <AmountSheet
      title={goal.name}
      header={
        // Os botões já trazem espaço embaixo; no cabeçalho ele sobra.
        <View style={{ flex: 1, marginRight: 12, marginBottom: -20 }}>
          <ChoiceTabs
            value={mode}
            onSelect={setMode}
            options={[
              { key: "deposit", label: "Guardar", color: colors.income },
              { key: "withdraw", label: "Retirar", color: colors.expense },
            ]}
          />
        </View>
      }
      hint={(value) =>
        value > 0
          ? `${goal.name}: fica com ${formatShortCurrency(saved + (isWithdrawal ? -value : value))}${ofTarget}`
          : `${goal.name}: ${formatShortCurrency(saved)}${ofTarget}`
      }
      problem={(value) => (isWithdrawal && value > saved ? `Você só tem ${formatShortCurrency(saved)} guardado aqui.` : null)}
      action={isWithdrawal ? "Retirar" : "Guardar"}
      actionLabel={isWithdrawal ? "Retirar valor" : "Guardar valor"}
      isWithdrawal={isWithdrawal}
      onSave={(value) => onConfirm(goal, isWithdrawal ? -value : value)}
      onClose={onClose}
    />
  );
}
