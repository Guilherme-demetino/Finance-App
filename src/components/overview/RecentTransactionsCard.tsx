import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import type { ComponentProps } from "react";
import { TouchableOpacity, View } from "react-native";

import { useTransactionActions } from "../../context/TransactionFormContext";
import { useTransactionsData } from "../../context/TransactionsContext";
import { makeStyles, Text, useTheme } from "../../theme";
import { formatCurrency } from "../../utils/currency";
import { formatDateToString } from "../../utils/dates";
import { dayLabel } from "../../utils/history/historyGroups";
import { latestTransactions } from "../../utils/recentTransactions";

// Fora do componente: o lint do React Compiler não aceita `new Date()` direto na renderização.
const now = () => new Date();

/** "Hoje", "Ontem" ou "15/12". */
function shortDay(date: string, today: Date): string {
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const isRecent = date === formatDateToString(today) || date === formatDateToString(yesterday);
  return isRecent ? dayLabel(date, today) : date.slice(0, 5);
}

/** Os três últimos lançamentos do mês mostrado; tocar edita, e "Histórico" abre a lista inteira. */
export function RecentTransactionsCard() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useStyles();
  const { formattedTransactions } = useTransactionsData();
  const { handleOpenEditTransaction } = useTransactionActions();

  const today = now();
  const items = latestTransactions(formattedTransactions, today);
  if (items.length === 0) return null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Últimos lançamentos</Text>
        <TouchableOpacity
          onPress={() => router.navigate("/dashboard/history")}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Abrir o Histórico"
        >
          <Text style={styles.link}>Histórico</Text>
        </TouchableOpacity>
      </View>
      {items.map((item, index) => {
        const isIncome = item.type === "income";
        const isTransfer = !!item.transferGroupId;
        const amount = formatCurrency(item.amount, { forceSign: isIncome ? "+" : "-" });
        const detail = [shortDay(item.date, today), isTransfer ? item.account : item.category].filter(Boolean).join(" · ");
        return (
          <TouchableOpacity
            key={item.id}
            style={[styles.row, index > 0 && styles.divider]}
            // Transferência não tem edição própria (mexeria só numa das pontas), como no Histórico.
            disabled={isTransfer}
            onPress={() => handleOpenEditTransaction(item)}
            accessibilityRole={isTransfer ? undefined : "button"}
            accessibilityLabel={`${isTransfer ? "" : "Editar "}${item.description}, ${amount}, ${detail}`}
          >
            <View style={[styles.iconTile, { backgroundColor: `${item.color}26` }]}>
              <Ionicons
                name={item.icon as ComponentProps<typeof Ionicons>["name"]}
                size={18}
                color={item.color}
              />
            </View>
            <View style={styles.texts}>
              <Text style={styles.name} numberOfLines={1}>
                {item.description}
              </Text>
              <Text style={styles.detail} numberOfLines={1}>
                {detail}
              </Text>
            </View>
            <Text style={[styles.amount, { color: isIncome ? colors.income : colors.textPrimary }]}>{amount}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: "700", flexShrink: 1 },
  link: { color: colors.accent, fontSize: 13, fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingVertical: 10, paddingHorizontal: 16 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  iconTile: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  texts: { flex: 1, gap: 2 },
  name: { color: colors.textPrimary, fontSize: 14, fontWeight: "500" },
  detail: { color: colors.textMuted, fontSize: 12 },
  amount: { fontSize: 14, fontWeight: "700" },
}));
