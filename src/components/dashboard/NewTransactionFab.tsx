import { Ionicons } from "@expo/vector-icons";

import { ScalePressable } from "../common/ScalePressable";
import { useTransactionActions } from "../../context/TransactionFormContext";
import { useFabLayout } from "../../hooks/useFabLayout";
import { useDashboardStyles } from "../../styles/dashboardStyles";
import { useTheme } from "../../theme";

/** Botão "+" flutuante; no Início dá lugar às ações rápidas. Só usa as ações (estáveis), então nunca re-renderiza por dados. */
export function NewTransactionFab() {
  const { colors } = useTheme();
  const styles = useDashboardStyles();
  const { openNewTransactionModal } = useTransactionActions();

  const { isVisible, bottom } = useFabLayout();
  if (!isVisible) return null;

  return (
    <ScalePressable
      style={[styles.fab, { bottom }]}
      onPress={openNewTransactionModal}
      accessibilityRole="button"
      accessibilityLabel="Nova transação"
    >
      <Ionicons name="add" size={28} color={colors.background} />
    </ScalePressable>
  );
}
