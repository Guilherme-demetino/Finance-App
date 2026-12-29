import { Ionicons } from "@expo/vector-icons";
import { View } from "react-native";

import { makeStyles, Text, useTheme } from "../../theme";
import type { PlanMonth } from "../../utils/budget/monthPlan";
import { AppButton } from "../common/AppButton";

interface MonthPlanNoticeProps {
  target: PlanMonth;
  onOpen: () => void;
  onDismiss: () => void;
}

function headline({ name, daysUntil }: PlanMonth): string {
  if (daysUntil === 0) return `${name} ainda não tem orçamento`;
  return daysUntil === 1 ? `${name} começa amanhã` : `${name} começa em ${daysUntil} dias`;
}

/** O convite para montar o orçamento do mês, no topo da tela Orçamento. */
export function MonthPlanNotice({ target, onOpen, onDismiss }: MonthPlanNoticeProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const name = target.name.toLowerCase();
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="calendar-outline" size={20} color={colors.accent} />
        <View style={styles.texts}>
          <Text style={styles.title}>{headline(target)}</Text>
          <Text style={styles.detail}>Deixe o orçamento pronto em um toque</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <AppButton label={`Montar ${name}`} onPress={onOpen} style={styles.open} />
        <AppButton label="Agora não" variant="ghost" accessibilityLabel={`Agora não, orçamento de ${name}`} onPress={onDismiss} />
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    gap: 12,
  },
  header: { flexDirection: "row", gap: 10 },
  texts: { flex: 1, minWidth: 0 },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: "700" },
  detail: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  actions: { flexDirection: "row", gap: 8 },
  open: { flex: 1 },
}));
