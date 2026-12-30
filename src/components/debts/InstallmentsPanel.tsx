import { View } from "react-native";

import { makeStyles, Text, useTheme } from "../../theme";
import { addMonthsToDateString } from "../../utils/dates";
import { installmentsLabel } from "../../utils/debts";
import { AppButton } from "../common/AppButton";
import { ChoiceTabs } from "../forms/ChoiceTabs";
import { Pill } from "../forms/Pill";

const COUNTS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

interface InstallmentsPanelProps {
  total: number;
  /** null = de uma vez. */
  count: number | null;
  /** Dia da primeira parcela; as outras caem no mesmo dia dos meses seguintes. */
  firstDate: string;
  onChange: (count: number | null) => void;
  onPickDate: () => void;
  onDone: () => void;
}

/** De uma vez ou em parcelas mensais, no lugar do teclado do formulário de dívida. */
export function InstallmentsPanel({ total, count, firstDate, onChange, onPickDate, onDone }: InstallmentsPanelProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <>
      <ChoiceTabs
        value={count ? "installments" : "once"}
        onSelect={(mode) => onChange(mode === "once" ? null : (count ?? 2))}
        options={[
          { key: "once", label: "De uma vez", color: colors.accent },
          { key: "installments", label: "Em parcelas", color: colors.accent },
        ]}
      />
      {count ? (
        <>
          <Text style={styles.summary}>{installmentsLabel(total, count)}</Text>
          <View style={styles.wrap}>
            {COUNTS.map((n) => (
              <Pill key={n} label={`${n}x`} selected={n === count} onPress={() => onChange(n)} />
            ))}
          </View>
          <View style={styles.wrap}>
            <Pill
              label={`1ª parcela em ${firstDate}`}
              icon="calendar-outline"
              accessibilityLabel={`Primeira parcela: ${firstDate}`}
              onPress={onPickDate}
            />
          </View>
          <Text style={styles.hint}>
            {`Uma por mês, até ${addMonthsToDateString(firstDate, count - 1)}. O Início avisa quando cada uma estiver perto de vencer.`}
          </Text>
        </>
      ) : null}
      <AppButton label="Pronto" onPress={onDone} />
    </>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  summary: { color: colors.accent, fontSize: 15, fontWeight: "700", textAlign: "center", marginBottom: 12 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  hint: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 14 },
}));
