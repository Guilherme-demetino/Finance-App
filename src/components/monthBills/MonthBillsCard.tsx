import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { View } from "react-native";

import { useTransactionsData } from "../../context/TransactionsContext";
import { makeStyles, Text, useTheme } from "../../theme";
import { formatCurrency } from "../../utils/currency";
import { summarizeBills, toMonthBills } from "../../utils/monthBills";
import { ScalePressable } from "../common/ScalePressable";

// Fora do componente: o lint do React Compiler não aceita `new Date()` direto na renderização.
const now = () => new Date();

/** Resumo das Contas do mês no Início: quanto falta pagar e entrar. Toca para abrir a tela. */
export function MonthBillsCard() {
  const router = useRouter();
  const styles = useStyles();
  const { colors } = useTheme();
  const { transactions, isLoadingTransactions } = useTransactionsData();

  if (isLoadingTransactions && transactions.length === 0) return null;

  const today = now();
  const bills = toMonthBills(transactions, today);
  const { toPay, toReceive, pendingCount, lateCount } = summarizeBills(bills, today);
  const left = `Falta pagar ${formatCurrency(toPay)} · Falta entrar ${formatCurrency(toReceive)}`;
  const subtitle =
    bills.length === 0
      ? "Marque o que já pagou e o que já recebeu"
      : pendingCount === 0
        ? "Tudo pago e recebido neste mês"
        : left;
  const late = lateCount === 0 ? null : lateCount === 1 ? "1 conta atrasada" : `${lateCount} contas atrasadas`;

  return (
    <ScalePressable
      onPress={() => router.push("/dashboard/bills")}
      style={[styles.card, late !== null && { borderColor: colors.expense }]}
      accessibilityRole="button"
      accessibilityLabel={`Contas do mês. ${subtitle}${late ? `. ${late}` : ""}`}
    >
      <View style={styles.iconTile}>
        <Ionicons name="checkmark-done-outline" size={20} color={colors.accent} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>Contas do mês</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        {late ? <Text style={[styles.subtitle, { color: colors.expense, fontWeight: "600" }]}>{late}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </ScalePressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: `${colors.accent}1F`,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, gap: 2 },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: "700" },
  subtitle: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
}));
