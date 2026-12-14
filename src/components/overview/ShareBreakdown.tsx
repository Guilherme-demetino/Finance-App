import { View } from "react-native";

import { Text, makeStyles } from "../../theme";
import { formatCurrency, formatShare } from "../../utils/currency";

/** Uma parte da receita: uma categoria ou o saldo livre. */
export interface ShareEntry {
  key: string;
  label: string;
  /** Nome nas barras, quando diferente do da legenda ("Saldo livre restante"). */
  barLabel?: string;
  color: string;
  amount: number;
  /** Porcentagem da receita (0–100, pode passar de 100). */
  percent: number;
  /** Nome pintado na cor da parte (o saldo livre, que não é categoria). */
  tinted?: boolean;
}

/** Legenda ao lado da rosca: bolinha, nome e a porcentagem "da receita". */
export function ShareLegend({ entries, emptyText = null }: { entries: ShareEntry[]; emptyText?: string | null }) {
  const styles = useStyles();
  return (
    <View style={styles.legend}>
      {entries.map((entry) => (
        <View key={entry.key} style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: entry.color }]} />
          <Text style={[styles.legendName, entry.tinted && { color: entry.color }]}>{entry.label}</Text>
          <View style={styles.legendPercentBox}>
            <Text style={styles.legendPercent}>{formatShare(entry.percent)}</Text>
            <Text style={styles.legendDesc}>da receita</Text>
          </View>
        </View>
      ))}
      {emptyText ? <Text style={styles.emptyText}>{emptyText}</Text> : null}
    </View>
  );
}

/** Uma barra por parte: nome, valor, porcentagem da receita e o quanto da barra ela enche. */
export function ShareBars({ entries }: { entries: ShareEntry[] }) {
  const styles = useStyles();
  return (
    <View style={styles.bars}>
      {entries.map((entry) => (
        <View key={entry.key}>
          <View style={styles.barHeader}>
            <View style={styles.barTitleGroup}>
              <View style={[styles.dot, { backgroundColor: entry.color }]} />
              <Text style={[styles.barTitle, entry.tinted && { color: entry.color }]} numberOfLines={1}>
                {entry.barLabel ?? entry.label}
              </Text>
            </View>
            <Text style={[styles.barAmount, entry.tinted && { color: entry.color }]}>
              {formatCurrency(entry.amount)}{" "}
              <Text style={styles.barPercent}>({formatShare(entry.percent)} da receita)</Text>
            </Text>
          </View>
          <View style={styles.barBackground}>
            <View style={[styles.barFill, { backgroundColor: entry.color, width: `${Math.min(Math.max(entry.percent, 0), 100)}%` }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  legend: {
    flex: 1,
    marginLeft: 20,
    gap: 12,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendName: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: "bold",
    flex: 1,
  },
  legendPercentBox: {
    alignItems: "flex-end",
  },
  legendPercent: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: "bold",
  },
  legendDesc: {
    color: colors.textPlaceholder,
    fontSize: 9,
  },
  emptyText: {
    color: colors.textPlaceholder,
    fontSize: 11,
    fontStyle: "italic",
  },
  bars: {
    gap: 20,
  },
  // Nome à esquerda e valor à direita, com folga entre os dois.
  barHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginBottom: 6,
  },
  barTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  barTitle: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: "bold",
    flexShrink: 1,
  },
  barAmount: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: "bold",
    textAlign: "right",
  },
  barPercent: {
    color: colors.textPlaceholder,
    fontWeight: "normal",
  },
  barBackground: {
    width: "100%",
    height: 6,
    backgroundColor: colors.background,
    borderRadius: 3,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 3,
  },
}));
