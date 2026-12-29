import { View } from "react-native";

import { MoneyText } from "../common/MoneyText";
import { Skeleton, SkeletonBlock } from "../common/Skeleton";
import { Text, makeStyles, useTheme, type ThemeColors } from "../../theme";
import { WARNING_THRESHOLD } from "../../utils/budget/alerts";
import { formatCurrency } from "../../utils/currency";

interface BalanceCardProps {
  totalBalance: number;
  totalIncome: number;
  totalExpense: number;
  /** Orçamento do mês; null = não definido (a barra não aparece). */
  budget: number | null;
  /** Gasto comparado com o orçamento (todas as contas); padrão, as despesas do cartão. */
  budgetSpent?: number;
  /** Lendo o mês: mantém o cartão e os rótulos, com blocos cinza no lugar dos valores. */
  isLoading?: boolean;
}

/**
 * Cor do saldo: verde quando sobra, vermelho quando falta e neutra quando é zero
 * (o verde passaria a ideia de "positivo" num mês ainda sem lançamentos).
 * Menos de meio centavo conta como zero, para arredondamentos não pintarem o saldo.
 */
export function balanceColor(totalBalance: number, colors: ThemeColors): string {
  if (Math.abs(totalBalance) < 0.005) return colors.textSecondary;
  return totalBalance > 0 ? colors.income : colors.expense;
}

/** Quanto do orçamento já foi gasto. null quando não há orçamento (ou ele é zero). */
export function budgetUsage(totalExpense: number, budget: number | null): number | null {
  if (budget === null || !(budget > 0)) return null;
  return totalExpense / budget;
}

/**
 * Cor da barra do orçamento: destaque até o aviso, âmbar a partir de 80% (o mesmo limite dos
 * avisos do Início e das notificações) e vermelho quando passa do orçamento.
 */
export function budgetBarColor(usage: number, colors: ThemeColors): string {
  if (usage >= 1) return colors.expense;
  if (usage >= WARNING_THRESHOLD) return colors.categoryAmber;
  return colors.accent;
}

/**
 * Cartão principal do Início: o saldo do mês em destaque, entradas e saídas logo abaixo e,
 * com orçamento definido, quanto dele já foi usado. O mês e o ano estão no cabeçalho.
 */
export function BalanceCard({ totalBalance, totalIncome, totalExpense, budget, budgetSpent = totalExpense, isLoading = false }: BalanceCardProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const usage = budgetUsage(budgetSpent, budget);
  const percent = usage === null ? 0 : Math.round(usage * 100);

  if (isLoading) {
    return (
      <View style={styles.card}>
        <View style={styles.balance}>
          <Text style={styles.label}>Saldo do mês</Text>
          <Skeleton>
            <SkeletonBlock width="55%" height={34} radius={10} style={styles.balanceSkeleton} />
          </Skeleton>
        </View>
        <View style={styles.row}>
          {["Receitas", "Despesas"].map((label) => (
            <View key={label} style={styles.box}>
              <Text style={styles.boxLabel}>{label}</Text>
              <Skeleton>
                <SkeletonBlock width="75%" height={16} style={styles.boxSkeleton} />
              </Skeleton>
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.balance}>
        <Text style={styles.label}>Saldo do mês</Text>
        <MoneyText
          value={totalBalance}
          fontSize={34}
          style={[styles.balanceValue, { color: balanceColor(totalBalance, colors) }]}
        />
      </View>

      <View style={styles.row}>
        <View style={styles.box} accessible accessibilityLabel={`Receitas: ${formatCurrency(totalIncome)}`}>
          <Text style={styles.boxLabel}>Receitas</Text>
          <Text style={[styles.boxValue, { color: colors.income }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {formatCurrency(totalIncome, { forceSign: "+" })}
          </Text>
        </View>
        <View style={styles.box} accessible accessibilityLabel={`Despesas: ${formatCurrency(totalExpense)}`}>
          <Text style={styles.boxLabel}>Despesas</Text>
          <Text style={[styles.boxValue, { color: colors.expense }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {formatCurrency(totalExpense, { forceSign: "-" })}
          </Text>
        </View>
      </View>

      {usage !== null && budget !== null && (
        <View
          style={styles.budget}
          accessible
          accessibilityLabel={`Orçamento usado: ${percent}%. ${formatCurrency(budgetSpent)} de ${formatCurrency(budget)}.`}
        >
          <View style={styles.budgetHeader}>
            <Text style={styles.budgetLabel}>Orçamento usado</Text>
            <Text style={styles.budgetPercent}>{percent}%</Text>
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${Math.min(percent, 100)}%`, backgroundColor: budgetBarColor(usage, colors) },
              ]}
            />
          </View>
          <Text style={styles.budgetDetail}>
            {formatCurrency(budgetSpent)} de {formatCurrency(budget)}
          </Text>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    width: "100%",
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 16,
  },
  balance: { gap: 4 },
  label: { color: colors.textSecondary, fontSize: 13, fontWeight: "500" },
  balanceValue: { fontWeight: "800", letterSpacing: -0.5 },
  row: { flexDirection: "row", gap: 10 },
  box: { flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 12, gap: 4 },
  boxLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: "500" },
  boxValue: { fontSize: 16, fontWeight: "700" },
  budget: { gap: 8 },
  budgetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  budgetLabel: { color: colors.textSecondary, fontSize: 13 },
  budgetPercent: { color: colors.textPrimary, fontSize: 13, fontWeight: "700" },
  track: { height: 8, borderRadius: 999, backgroundColor: colors.surfaceAlt, overflow: "hidden" },
  fill: { height: 8, borderRadius: 999 },
  balanceSkeleton: { marginTop: 4 },
  // Dentro da caixa (fundo surfaceAlt) o bloco usa a cor do contorno, senão some.
  boxSkeleton: { marginTop: 4, backgroundColor: colors.border },
  budgetDetail: { color: colors.textMuted, fontSize: 12 },
}));
