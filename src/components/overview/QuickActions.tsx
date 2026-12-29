import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { View } from "react-native";

import { useTransactionActions } from "../../context/TransactionFormContext";
import { makeStyles, Text, useTheme } from "../../theme";
import { ScalePressable } from "../common/ScalePressable";

/** Atalhos do Início para lançar sem passar pelo "+": cada um abre o formulário já no tipo certo. */
export function QuickActions({ onTransfer }: { onTransfer: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { openFromShortcut } = useTransactionActions();

  const actions: {
    label: string;
    hint: string;
    icon: ComponentProps<typeof Ionicons>["name"];
    color?: string;
    onPress: () => void;
  }[] = [
    { label: "Receita", hint: "Nova receita", icon: "arrow-up-outline", color: colors.income, onPress: () => openFromShortcut("income") },
    { label: "Despesa", hint: "Nova despesa", icon: "arrow-down-outline", color: colors.expense, onPress: () => openFromShortcut("expense") },
    { label: "Transferir", hint: "Transferir entre contas", icon: "swap-horizontal-outline", onPress: onTransfer },
    // O atalho "Recibo" saiu por enquanto (28/12/2026). A leitura continua pronta: é só voltar a chamar openFromShortcut("receipt").
  ];

  return (
    <View style={styles.row}>
      {actions.map(({ label, hint, icon, color, onPress }) => (
        <ScalePressable
          key={label}
          style={styles.action}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={hint}
        >
          <View style={[styles.tile, color ? { backgroundColor: `${color}1F` } : null]}>
            <Ionicons name={icon} size={24} color={color ?? colors.textPrimary} />
          </View>
          <Text style={styles.label} numberOfLines={1}>
            {label}
          </Text>
        </ScalePressable>
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  row: { flexDirection: "row", gap: 8, marginBottom: 16 },
  action: { flex: 1, alignItems: "center", gap: 6 },
  tile: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: { color: colors.textPrimary, fontSize: 12, fontWeight: "500" },
}));
