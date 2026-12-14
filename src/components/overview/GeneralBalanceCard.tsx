import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { groupByCategory } from "../../utils/budget/categoryBreakdown";
import { formatCompactCurrency, formatShare } from "../../utils/currency";
import { DonutChart } from "./DonutChart";
import { ShareBars, ShareLegend, type ShareEntry } from "./ShareBreakdown";
import { Text, makeStyles, useTheme } from "../../theme";

interface Transaction {
  id: string;
  amount: number;
  type: string;
  category?: string;
  color?: string; // <-- Adicionado para ler a cor que vem do banco
  transferGroupId?: string | null;
}

interface GeneralBalanceCardProps {
  totalIncome: number;
  totalExpense: number;
  transactions: Transaction[];
}

// "Saldo Livre" não é uma categoria de transação — é o saldo restante
// depois das despesas, sempre na cor de receita.

type ViewMode = "expense" | "income";

export function GeneralBalanceCard({
  totalIncome,
  totalExpense,
  transactions,
}: GeneralBalanceCardProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [viewMode, setViewMode] = useState<ViewMode>("expense");

  const saldoLivre = Math.max(0, totalIncome - totalExpense);
  const comprometidoPercent =
    totalIncome > 0 ? (totalExpense / totalIncome) * 100 : 0;

  // Transferência entre contas não é receita nem despesa de verdade: fora da análise por categoria.
  const realTransactions = transactions.filter((t) => !t.transferGroupId);
  const expenseData = groupByCategory(
    realTransactions.filter((t) => t.type === "expense"),
    totalIncome,
    colors.textSecondary,
  );
  const incomeData = groupByCategory(
    realTransactions.filter((t) => t.type === "income"),
    totalIncome,
    colors.textSecondary,
  );

  const isExpenseView = viewMode === "expense";
  const categoryData = isExpenseView ? expenseData : incomeData;

  // O saldo livre não é categoria: é o que sobra da receita depois das despesas, na cor de receita.
  const freeShare: ShareEntry = {
    key: "saldo-livre",
    label: "Saldo livre",
    barLabel: "Saldo livre restante",
    color: colors.income,
    amount: saldoLivre,
    percent: totalIncome > 0 ? (saldoLivre / totalIncome) * 100 : 0,
    tinted: true,
  };
  const categoryShares: ShareEntry[] = categoryData.map((item) => ({
    key: item.originalName,
    label: item.originalName,
    color: item.color,
    amount: item.amount,
    percent: item.percent,
  }));

  // Na visão de despesas, a rosca também tem a fatia do saldo livre.
  // Na visão de receitas, as categorias já somam 100% da receita.
  const slices = (isExpenseView ? [freeShare, ...categoryShares] : categoryShares)
    .map((entry) => ({ value: entry.amount, color: entry.color }))
    .filter((slice) => slice.value > 0);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={{ flex: 1, minWidth: 0, marginRight: 12 }}>
          <Text style={styles.title}>
            {isExpenseView ? "Análise de gastos" : "Análise de receitas"}
          </Text>
          <Text style={styles.subtitle}>
            {isExpenseView
              ? "Distribuição de despesas e saldo livre"
              : "Distribuição das receitas por categoria"}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.comprometidoLabel}>Comprometido</Text>
          <Text style={styles.comprometidoValue}>
            {formatShare(comprometidoPercent)}
          </Text>
        </View>
      </View>

      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[styles.toggleButton, isExpenseView && styles.toggleButtonActive]}
          onPress={() => setViewMode("expense")}
        >
          <Text
            style={[
              styles.toggleButtonText,
              isExpenseView && styles.toggleButtonTextActive,
            ]}
          >
            Despesas
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleButton, !isExpenseView && styles.toggleButtonActive]}
          onPress={() => setViewMode("income")}
        >
          <Text
            style={[
              styles.toggleButtonText,
              !isExpenseView && styles.toggleButtonTextActive,
            ]}
          >
            Receitas
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.chartContainer}>
        <DonutChart
          slices={slices}
          total={totalIncome}
          centerLabel={isExpenseView ? "Saldo livre" : "Receitas"}
          centerValue={totalIncome > 0 ? formatCompactCurrency(isExpenseView ? saldoLivre : totalIncome) : null}
        />
        <ShareLegend
          entries={[...(isExpenseView ? [freeShare] : []), ...categoryShares.slice(0, 3)]}
          emptyText={
            categoryShares.length === 0
              ? isExpenseView
                ? "Nenhuma despesa neste período"
                : "Nenhuma receita neste período"
              : null
          }
        />
      </View>

      <ShareBars entries={isExpenseView ? [freeShare, ...categoryShares] : categoryShares} />
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  // Mesmo tamanho e peso dos títulos dos outros cartões do Início (chartTitle).
  title: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "bold",
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },
  comprometidoLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: "600",
  },
  comprometidoValue: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "bold",
    marginTop: 2,
  },
  toggleRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 20,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.surfaceAlt,
  },
  toggleButtonActive: {
    borderColor: colors.border,
  },
  toggleButtonText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "bold",
  },
  toggleButtonTextActive: {
    color: colors.textPrimary,
  },
  chartContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 30,
  },
}));
