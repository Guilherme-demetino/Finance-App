import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity, View } from "react-native";

import { AppButton } from "../common/AppButton";
import type { CategoryBudgetItem } from "../../hooks/budget/useCategoryBudgets";
import { Text, TextInput, makeStyles, useTheme } from "../../theme";
import { usageLevel, usagePercent } from "../../utils/budget/monthBudget";
import { formatCurrency } from "../../utils/currency";
import { usageColor } from "./usageColor";

interface CategoryGoalEditorProps {
  category: string;
  hasGoal: boolean;
  draftAmount: string;
  onChangeAmount: (text: string) => void;
  onSave: () => void;
  /** "Repetir todo mês, até eu mudar". */
  repeat: boolean;
  onToggleRepeat: () => void;
  error: string | null;
  onRemoveGoal: () => void;
  /** Ausente quando a categoria não existe na tabela (só aparece por causa de gastos antigos). */
  onDeleteCategory?: () => void;
}

/** Editor da meta de uma categoria (valor, repetir todo mês, remover), aberto pelo toque na linha. */
export function CategoryGoalEditor({
  category,
  hasGoal,
  draftAmount,
  onChangeAmount,
  onSave,
  repeat,
  onToggleRepeat,
  error,
  onRemoveGoal,
  onDeleteCategory,
}: CategoryGoalEditorProps) {
  const { colors } = useTheme();
  return (
    <View style={{ paddingBottom: 12 }}>
      <View
        style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
      >
        <TextInput
          style={{
            flex: 1,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 10,
            padding: 10,
            color: colors.textPrimary,
            fontSize: 14,
          }}
          keyboardType="numeric"
          value={draftAmount}
          onChangeText={onChangeAmount}
          placeholder="R$ 0,00"
          placeholderTextColor={colors.textPlaceholder}
          accessibilityLabel={`Valor da meta de ${category}`}
          autoFocus
        />
        <AppButton size="sm" label="Salvar" onPress={onSave} accessibilityLabel={`Salvar meta de ${category}`} />
      </View>

      <TouchableOpacity
        onPress={onToggleRepeat}
        style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10, paddingVertical: 4 }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: repeat }}
        accessibilityLabel={`Repetir a meta de ${category} todo mês`}
      >
        <Ionicons
          name={repeat ? "checkbox" : "square-outline"}
          size={18}
          color={repeat ? colors.accent : colors.textMuted}
        />
        <Text style={{ color: colors.textSecondary, fontSize: 13, flex: 1 }}>
          Repetir todo mês, até eu mudar
        </Text>
      </TouchableOpacity>

      {error ? (
        <Text
          style={{ color: colors.expense, fontSize: 12, marginTop: 8, lineHeight: 17 }}
          accessibilityRole="alert"
        >
          {error}
        </Text>
      ) : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 24 }}>
        {hasGoal ? <TextAction label="Remover meta" accessibilityLabel={`Remover meta de ${category}`} onPress={onRemoveGoal} /> : null}
        {onDeleteCategory ? (
          <TextAction label="Excluir categoria" accessibilityLabel={`Excluir categoria ${category}`} onPress={onDeleteCategory} />
        ) : null}
      </View>
    </View>
  );
}

function TextAction({ label, accessibilityLabel, onPress }: { label: string; accessibilityLabel: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{ paddingVertical: 12, marginTop: 4 }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Text style={{ color: colors.expense, fontSize: 13, fontWeight: "600" }}>{label}</Text>
    </TouchableOpacity>
  );
}

interface CategoryGoalRowProps {
  item: CategoryBudgetItem;
  isOpen: boolean;
  onPress: () => void;
}

/** A linha de uma categoria: nome, quanto resta (ou passou) e a barra. O toque abre ou fecha o ajuste. */
export function CategoryGoalRow({ item, isOpen, onPress }: CategoryGoalRowProps) {
  const { colors } = useTheme();
  const styles = useRowStyles();
  const goal = item.goal ?? 0;
  const hasGoal = goal > 0;
  const remaining = goal - item.spent;
  const percent = usagePercent(item.spent, goal);
  const color = usageColor(usageLevel(item.spent, goal), colors);
  const status = !hasGoal
    ? "Definir meta"
    : remaining < 0
      ? `Passou ${formatCurrency(-remaining)}`
      : `Resta ${formatCurrency(remaining)}`;
  const detail = hasGoal
    ? `${formatCurrency(item.spent)} de ${formatCurrency(goal)} · ${percent}%${item.repeatMonthly ? " · Repete todo mês" : ""}`
    : item.spent > 0
      ? `${formatCurrency(item.spent)} gastos, sem meta`
      : "Sem gastos no mês";

  return (
    <TouchableOpacity
      onPress={onPress}
      style={styles.row}
      accessibilityRole="button"
      accessibilityLabel={isOpen ? `Fechar a edição da meta de ${item.category}` : `Editar meta de ${item.category}`}
      accessibilityValue={{ text: hasGoal ? `${status}. ${detail}` : detail }}
      accessibilityState={{ expanded: isOpen }}
    >
      <View style={styles.header}>
        <View style={[styles.dot, { backgroundColor: item.color }]} />
        <Text style={styles.name} numberOfLines={1}>
          {item.category}
        </Text>
        <Text style={[styles.status, { color: hasGoal ? color : colors.accent }]}>{status}</Text>
        <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={16} color={colors.textMuted} />
      </View>
      {hasGoal ? (
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.min(percent, 100)}%`, backgroundColor: color }]} />
        </View>
      ) : null}
      <Text style={styles.detail}>{detail}</Text>
    </TouchableOpacity>
  );
}

const useRowStyles = makeStyles(({ colors }) => ({
  row: { paddingVertical: 12, gap: 8 },
  header: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { flex: 1, minWidth: 0, color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
  status: { fontSize: 13, fontWeight: "700" },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceAlt, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 4 },
  detail: { color: colors.textMuted, fontSize: 12 },
}));
