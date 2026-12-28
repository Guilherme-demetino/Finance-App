import { useRouter } from "expo-router";
import { TouchableOpacity, View } from "react-native";

import { CATEGORY_COLORS } from "../../constants/colors";
import { useBudgetData } from "../../context/BudgetContext";
import { useSubscriptionsContext } from "../../context/SubscriptionsContext";
import { useTransactionsData } from "../../context/TransactionsContext";
import { useMonthInsights } from "../../hooks/useMonthInsights";
import { makeStyles, Text, useTheme } from "../../theme";
import { groupByCategory } from "../../utils/budget/categoryBreakdown";
import { formatChange, formatCurrency } from "../../utils/currency";
import type { HealthStatus } from "../../utils/financialHealth";
import { ScalePressable } from "../common/ScalePressable";

interface Tile {
  label: string;
  value: string;
  detail: string;
  color?: string;
  detailColor?: string;
  screen: "analysis" | "subscriptions";
}

// Fora do componente: o lint do React Compiler não aceita `new Date()` direto na renderização.
const lastDayOfThisMonth = () => {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
};

/** Resumo do mês no Início, em quatro blocos: cada um mostra só o número e abre os detalhes. */
export function SummaryTiles() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useStyles();
  const { transactions } = useTransactionsData();
  const { comparison } = useBudgetData();
  const { summary, alerts, subscriptions } = useSubscriptionsContext();
  const { health, projection } = useMonthInsights();

  const healthColors: Record<HealthStatus, string> = {
    healthy: colors.income,
    attention: colors.textPrimary,
    risk: colors.expense,
    "no-data": colors.textPrimary,
  };

  const firstTile = (): Tile => {
    if (projection) {
      const { projectedBalance } = projection;
      return {
        label: "Previsão do mês",
        value: formatCurrency(projectedBalance),
        detail: `saldo no dia ${lastDayOfThisMonth()}`,
        color: projectedBalance >= 0 ? colors.income : colors.expense,
        screen: "analysis",
      };
    }
    // Fora do mês atual não há previsão: mostra para onde foi mais dinheiro.
    const [top] = groupByCategory(
      transactions.filter((item) => item.type === "expense" && !item.transfer_group_id),
      0,
      CATEGORY_COLORS.categoryNeutral,
    );
    return {
      label: "Maior gasto",
      value: top?.originalName ?? "–",
      detail: top ? `${formatCurrency(top.amount)} no mês` : "nenhum gasto no mês",
      screen: "analysis",
    };
  };

  const comparisonTile = (): Tile => {
    // "Novembro de 2026" → "novembro": o ano não cabe no bloco.
    const previousMonth = comparison?.previousMonthLabel.split(" ")[0].toLowerCase();
    const label = previousMonth ? `Contra ${previousMonth}` : "Contra o mês anterior";
    const change = comparison?.hasPreviousData ? comparison.changePercent : null;
    if (change === null) return { label, value: "–", detail: "nada para comparar", screen: "analysis" };
    return {
      label,
      value: formatChange(change),
      detail: change > 0 ? "gastou mais" : change < 0 ? "gastou menos" : "gastou igual",
      color: change > 0 ? colors.expense : change < 0 ? colors.income : undefined,
      screen: "analysis",
    };
  };

  const hasRise = alerts.length > 0;
  const tiles: Tile[] = [
    firstTile(),
    {
      label: "Saúde financeira",
      value: health.score === null ? "–" : `${health.score}/100`,
      detail: health.statusLabel,
      color: healthColors[health.status],
      screen: "analysis",
    },
    subscriptions.length === 0
      ? { label: "Assinaturas", value: "–", detail: "toque para cadastrar", screen: "subscriptions" }
      : {
          label: "Assinaturas",
          value: formatCurrency(summary.monthlyTotal),
          detail: hasRise ? `por mês · ${alerts.length} ${alerts.length === 1 ? "reajuste" : "reajustes"}` : "por mês",
          detailColor: hasRise ? colors.expense : undefined,
          screen: "subscriptions",
        },
    comparisonTile(),
  ];

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title}>Resumo</Text>
        <TouchableOpacity onPress={() => router.push("/dashboard/analysis")} hitSlop={12} accessibilityRole="button">
          <Text style={styles.link}>Ver análises</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.grid}>
        {tiles.map(({ label, value, detail, color, detailColor, screen }) => (
          <ScalePressable
            key={label}
            style={styles.tile}
            onPress={() => router.push(`/dashboard/${screen}`)}
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${value === "–" ? "" : `${value}, `}${detail}`}
          >
            <Text style={styles.label} numberOfLines={1}>
              {label}
            </Text>
            <Text style={[styles.value, color ? { color } : null]} numberOfLines={1} adjustsFontSizeToFit>
              {value}
            </Text>
            <Text style={[styles.label, detailColor ? { color: detailColor } : null]} numberOfLines={1}>
              {detail}
            </Text>
          </ScalePressable>
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  section: { gap: 10, marginBottom: 16 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: "700" },
  link: { color: colors.accent, fontSize: 13, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    // Dois por linha: a base menor que a metade deixa espaço para o vão, e o flexGrow preenche o resto.
    flexBasis: "45%",
    flexGrow: 1,
    gap: 6,
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: { color: colors.textMuted, fontSize: 12 },
  value: { color: colors.textPrimary, fontSize: 18, fontWeight: "800" },
}));
