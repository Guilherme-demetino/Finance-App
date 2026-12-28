import { Ionicons } from "@expo/vector-icons";
import { usePathname } from "expo-router";

import { ScalePressable } from "../common/ScalePressable";
import { useTransactionActions } from "../../context/TransactionFormContext";
import { useDashboardStyles } from "../../styles/dashboardStyles";
import { useTheme } from "../../theme";

/** Botão "+" flutuante; no Início dá lugar às ações rápidas. Só usa as ações (estáveis), então nunca re-renderiza por dados. */
export function NewTransactionFab() {
  const { colors, fontScale } = useTheme();
  const styles = useDashboardStyles();
  const { openNewTransactionModal } = useTransactionActions();

  const pathname = usePathname();
  if (pathname === "/dashboard") return null;

  // Acompanha o crescimento da barra de abas (fontScale maior por acessibilidade) para não colar nela.
  const bottom = 100 + Math.round((fontScale - 1) * 20);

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
