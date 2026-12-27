import { View } from "react-native";
import { CATEGORY_COLORS } from "../../constants/colors";
import { useAccounts } from "../../hooks/useAccounts";
import { Text, makeStyles, useTheme } from "../../theme";
import type { EnrichedTransaction } from "../../types";
import { groupBalancesByAccount } from "../../utils/accountBalances";
import { formatCurrency } from "../../utils/currency";
import { AppButton } from "../common/AppButton";

interface AccountBalancesCardProps {
  transactions: EnrichedTransaction[];
  /** Abre a transferência entre contas. */
  onTransfer: () => void;
}

/** Saldo do mês por conta e o atalho para transferir. Só aparece com mais de uma conta (com uma só, o saldo do mês já basta). */
export function AccountBalancesCard({ transactions, onTransfer }: AccountBalancesCardProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { options } = useAccounts();
  const balances = groupBalancesByAccount(transactions);

  if (balances.length < 2 && options.length < 2) return null;

  const colorFor = (name: string) => options.find((option) => option.name === name)?.color ?? CATEGORY_COLORS.categoryNeutral;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Saldo por conta</Text>
        <AppButton
          size="sm"
          variant="outline"
          icon="swap-horizontal-outline"
          label="Transferir"
          onPress={onTransfer}
          accessibilityLabel="Transferir entre contas"
        />
      </View>
      {balances.length === 0 ? <Text style={styles.empty}>Nenhum lançamento neste mês.</Text> : null}
      {balances.map((item) => (
        <View key={item.account} style={styles.row}>
          <View style={styles.nameGroup}>
            <View style={[styles.dot, { backgroundColor: colorFor(item.account) }]} />
            <Text style={styles.name} numberOfLines={1}>
              {item.account}
            </Text>
          </View>
          <Text style={[styles.amount, { color: item.balance >= 0 ? colors.income : colors.expense }]}>
            {formatCurrency(item.balance)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    width: "100%",
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.surfaceAlt,
  },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 8 },
  title: { color: colors.textMuted, fontSize: 13, flexShrink: 1 },
  empty: { color: colors.textMuted, fontSize: 13 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
  nameGroup: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1, marginRight: 12 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { color: colors.textPrimary, fontSize: 14, fontWeight: "600", flexShrink: 1 },
  amount: { fontSize: 14, fontWeight: "bold" },
}));
