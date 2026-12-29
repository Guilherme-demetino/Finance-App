import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { TouchableOpacity, View } from "react-native";

import { AppButton, IconButton } from "../common/AppButton";
import { FormError, FormField } from "../forms/FormField";
import { Pill } from "../forms/Pill";
import type { CategoryBudgetItem } from "../../hooks/budget/useCategoryBudgets";
import { Text, makeStyles, useTheme } from "../../theme";
import { usageLevel, usagePercent, type CoverSuggestion } from "../../utils/budget/monthBudget";
import { formatCurrencyInput, formatShortCurrency, parseCurrencyInput, toCurrencyInput } from "../../utils/currency";
import { usageColor } from "./usageColor";

/** Quanto os botões − e + mudam a meta por toque. */
const STEP = 50;

interface CategoryGoalAdjusterProps {
  item: CategoryBudgetItem;
  /** Quem pode cobrir o que passou; null quando não passou ou ninguém tem sobra. */
  cover: CoverSuggestion | null;
  onCover: (suggestion: CoverSuggestion) => void;
  onSave: (amount: number, repeat: boolean) => void;
  onClose: () => void;
  onRemoveGoal: () => void;
  /** Ausente quando a categoria não existe na tabela (só aparece por causa de gastos antigos). */
  onDeleteCategory?: () => void;
}

/** O ajuste da meta, dentro da própria linha: − e +, valor digitado, média, repetir e "Cobrir com…". */
export function CategoryGoalAdjuster({ item, cover, onCover, onSave, onClose, onRemoveGoal, onDeleteCategory }: CategoryGoalAdjusterProps) {
  const styles = useAdjusterStyles();
  const { category, average } = item;
  const hasGoal = item.goal !== null && item.goal > 0;
  // O valor fica aqui (e não só no item) para vários toques seguidos somarem sem esperar a releitura.
  const [amount, setAmount] = useState(item.goal ?? 0);
  // Sem meta ainda, o padrão é repetir: a maioria dos gastos se repete todo mês.
  const [repeat, setRepeat] = useState(hasGoal ? item.repeatMonthly : true);
  /** Texto do campo enquanto digita; null = botões − e +. */
  const [draft, setDraft] = useState<string | null>(hasGoal ? null : "");
  const [error, setError] = useState<string | null>(null);

  const change = (next: number, nextRepeat = repeat) => {
    if (next <= 0) return;
    setAmount(next);
    setRepeat(nextRepeat);
    setDraft(null);
    onSave(next, nextRepeat);
  };
  const saveDraft = () => {
    const typed = parseCurrencyInput(draft ?? "");
    if (typed === null || typed <= 0) {
      setError(hasGoal ? 'Digite um valor maior que zero, ou use "Remover meta".' : "Digite o valor da meta.");
      return;
    }
    onSave(typed, repeat);
    onClose();
  };

  return (
    <View style={styles.box}>
      {cover ? (
        <Pill
          highlighted
          icon="swap-horizontal"
          label={`Cobrir com ${cover.donor.category} · só este mês`}
          accessibilityLabel={`Cobrir ${formatShortCurrency(cover.amount)} de ${category} com ${cover.donor.category}, só este mês`}
          onPress={() => onCover(cover)}
        />
      ) : null}

      {draft === null ? (
        <View style={styles.stepper}>
          <IconButton icon="remove" onPress={() => change(amount - STEP)} accessibilityLabel={`Diminuir a meta de ${category} em R$ ${STEP}`} />
          <TouchableOpacity
            style={styles.amount}
            onPress={() => setDraft(toCurrencyInput(amount))}
            accessibilityRole="button"
            accessibilityLabel={`Digitar a meta de ${category}, ${formatShortCurrency(amount)}`}
          >
            <Text style={styles.amountText}>{`Meta ${formatShortCurrency(amount)}`}</Text>
            <Ionicons name="create-outline" size={15} color={styles.icon.color} />
          </TouchableOpacity>
          <IconButton icon="add" onPress={() => change(amount + STEP)} accessibilityLabel={`Aumentar a meta de ${category} em R$ ${STEP}`} />
        </View>
      ) : (
        <View style={styles.typing}>
          <FormField
            label="Meta do mês"
            value={draft}
            onChangeText={(text) => {
              setError(null);
              setDraft(formatCurrencyInput(text));
            }}
            keyboardType="numeric"
            placeholder="0,00"
            accessibilityLabel={`Valor da meta de ${category}`}
            autoFocus
            style={styles.field}
          />
          <AppButton size="sm" variant="primary" label="Salvar" onPress={saveDraft} accessibilityLabel={`Salvar meta de ${category}`} />
        </View>
      )}
      <FormError message={error} />

      <View style={styles.pills}>
        {average ? (
          <Pill
            label={`Média: ${formatShortCurrency(average)}`}
            accessibilityLabel={`Usar a média dos últimos 3 meses em ${category}, ${formatShortCurrency(average)}`}
            onPress={() => change(average)}
          />
        ) : null}
        <Pill
          label="Repete todo mês"
          highlighted={repeat}
          checked={repeat}
          accessibilityLabel={`Repetir a meta de ${category} todo mês`}
          onPress={() => (draft === null ? change(amount, !repeat) : setRepeat(!repeat))}
        />
      </View>

      <View style={styles.actions}>
        {hasGoal ? <TextAction label="Remover meta" accessibilityLabel={`Remover meta de ${category}`} onPress={onRemoveGoal} /> : null}
        {onDeleteCategory ? (
          <TextAction label="Excluir categoria" accessibilityLabel={`Excluir categoria ${category}`} onPress={onDeleteCategory} />
        ) : null}
      </View>
    </View>
  );
}

function TextAction({ label, accessibilityLabel, onPress }: { label: string; accessibilityLabel: string; onPress: () => void }) {
  const styles = useAdjusterStyles();
  return (
    <TouchableOpacity onPress={onPress} style={styles.action} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      <Text style={styles.actionText}>{label}</Text>
    </TouchableOpacity>
  );
}

const useAdjusterStyles = makeStyles(({ colors }) => ({
  box: { gap: 10, paddingBottom: 6 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 8 },
  amount: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  amountText: { color: colors.textPrimary, fontSize: 16, fontWeight: "700" },
  icon: { color: colors.textMuted },
  typing: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  field: { flex: 1, marginBottom: 0 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  actions: { flexDirection: "row", flexWrap: "wrap", columnGap: 24 },
  action: { paddingVertical: 10 },
  actionText: { color: colors.expense, fontSize: 13, fontWeight: "600" },
}));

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
      ? `Passou ${formatShortCurrency(-remaining)}`
      : `Resta ${formatShortCurrency(remaining)}`;
  const detail = hasGoal
    ? `${formatShortCurrency(item.spent)} de ${formatShortCurrency(goal)} · ${percent}%`
    : item.spent > 0
      ? `${formatShortCurrency(item.spent)} gastos, sem meta`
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
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { flex: 1, minWidth: 0, color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
  status: { fontSize: 13, fontWeight: "700" },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 4 },
  detail: { color: colors.textSecondary, fontSize: 12 },
}));
