import { View } from "react-native";

import { makeStyles, Text, useTheme } from "../../theme";
import { formatCurrency } from "../../utils/currency";
import type { BillsSummary as Summary } from "../../utils/monthBills";

interface SummaryBoxProps {
  title: string;
  done: number;
  leftLabel: string;
  left: number;
  color: string;
  valueColor: string;
}

function SummaryBox({ title, done, leftLabel, left, color, valueColor }: SummaryBoxProps) {
  const styles = useStyles();
  const total = done + left;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <View
      style={styles.box}
      accessible
      accessibilityLabel={`${title}: ${formatCurrency(done)}. ${leftLabel} ${formatCurrency(left)}`}
    >
      <Text style={styles.label}>{title}</Text>
      <Text style={[styles.value, { color: valueColor }]} numberOfLines={1} adjustsFontSizeToFit>
        {formatCurrency(done)}
      </Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percent}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.left}>
        {leftLabel} <Text style={styles.leftValue}>{formatCurrency(left)}</Text>
      </Text>
    </View>
  );
}

/** Topo das Contas do mês: o que entrou e o que foi pago, quanto falta, e o saldo de agora e do fim do mês. */
export function BillsSummary({ summary }: { summary: Summary }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <SummaryBox
          title="Receitas · entrou"
          done={summary.received}
          leftLabel="Falta entrar"
          left={summary.toReceive}
          color={colors.income}
          valueColor={colors.income}
        />
        <SummaryBox
          title="Despesas · pago"
          done={summary.paid}
          leftLabel="Falta pagar"
          left={summary.toPay}
          color={colors.expense}
          valueColor={colors.textPrimary}
        />
      </View>
      <View style={styles.totals}>
        <View style={styles.total}>
          <Text style={styles.label}>Saldo hoje</Text>
          <Text style={styles.totalValue}>{formatCurrency(summary.balanceNow)}</Text>
          <Text style={styles.hint}>recebido − pago</Text>
        </View>
        <View style={[styles.total, styles.totalRight]}>
          <Text style={styles.label}>Previsto no fim do mês</Text>
          <Text style={styles.totalValue}>{formatCurrency(summary.forecast)}</Text>
          <Text style={styles.hint}>sem cartão de crédito</Text>
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  container: { gap: 10 },
  row: { flexDirection: "row", gap: 10 },
  box: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 12,
    gap: 6,
  },
  label: { color: colors.textSecondary, fontSize: 12 },
  value: { fontSize: 17, fontWeight: "700" },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
  left: { color: colors.textSecondary, fontSize: 11 },
  leftValue: { color: colors.textPrimary, fontSize: 11, fontWeight: "600" },
  totals: { flexDirection: "row", gap: 10, paddingHorizontal: 4 },
  total: { flex: 1, gap: 2 },
  totalRight: { alignItems: "flex-end" },
  totalValue: { color: colors.textPrimary, fontSize: 15, fontWeight: "700" },
  hint: { color: colors.textMuted, fontSize: 11 },
}));
