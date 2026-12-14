import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity, View } from "react-native";

import type { CategoryBudgetItem } from "../hooks/useCategoryBudgets";
import { Text, TextInput, useTheme } from "../theme";
import { WARNING_THRESHOLD } from "../utils/alerts";
import { formatCurrency as formatCurrencyDisplay } from "../utils/currency";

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
}

/** Editor da meta de uma categoria (valor, repetir todo mês, remover), aberto pelo lápis da linha. */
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
}: CategoryGoalEditorProps) {
  const { colors } = useTheme();
  return (
    <View>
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
        <TouchableOpacity
          style={{
            backgroundColor: colors.surfaceAlt,
            borderWidth: 1,
            borderColor: colors.border,
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderRadius: 10,
          }}
          onPress={onSave}
          accessibilityRole="button"
          accessibilityLabel={`Salvar meta de ${category}`}
        >
          <Text
            style={{
              color: colors.textPrimary,
              fontWeight: "bold",
              fontSize: 13,
            }}
          >
            Salvar
          </Text>
        </TouchableOpacity>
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

      {hasGoal ? (
        <TouchableOpacity
          onPress={onRemoveGoal}
          style={{ alignSelf: "flex-start", paddingVertical: 10, marginTop: 4 }}
          accessibilityRole="button"
          accessibilityLabel={`Remover meta de ${category}`}
        >
          <Text style={{ color: colors.expense, fontSize: 13, fontWeight: "600" }}>
            Remover meta
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/** Barra de quanto da meta já foi gasto, com "R$ X de R$ Y" e quanto falta (ou passou). */
export function CategoryGoalProgress({ item }: { item: CategoryBudgetItem }) {
  const { colors } = useTheme();
  const goal = item.goal ?? 0;
  const percent = goal > 0 ? item.spent / goal : 0;
  const remaining = goal - item.spent;
  const isOverBudget = remaining < 0;
  // Mesmo limite dos avisos do Início e das notificações (80%).
  const barColor = percent < WARNING_THRESHOLD ? colors.income : percent < 1 ? colors.categoryAmber : colors.expense;

  return (
    <View>
      <View
        style={{
          height: 8,
          borderRadius: 4,
          backgroundColor: colors.surfaceAlt,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            height: "100%",
            width: `${Math.min(percent * 100, 100)}%`,
            backgroundColor: barColor,
            borderRadius: 4,
          }}
        />
      </View>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          marginTop: 6,
        }}
      >
        <Text style={{ fontSize: 11, color: colors.textMuted }}>
          {formatCurrencyDisplay(item.spent)} de{" "}
          {formatCurrencyDisplay(goal)}
        </Text>
        <Text
          style={{
            fontSize: 11,
            fontWeight: "bold",
            color: isOverBudget ? colors.expense : colors.income,
          }}
        >
          {isOverBudget
            ? `${formatCurrencyDisplay(Math.abs(remaining))} acima`
            : `${formatCurrencyDisplay(remaining)} restantes`}
        </Text>
      </View>
      {item.repeatMonthly ? (
        <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 4 }}>
          Repete todo mês
        </Text>
      ) : null}
    </View>
  );
}
