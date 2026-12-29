import { useState } from "react";
import { View } from "react-native";
import type { CategoryBudgetItem } from "../../hooks/budget/useCategoryBudgets";
import { useDashboardStyles } from "../../styles/dashboardStyles";
import { splitByGoal, unassignedBudget } from "../../utils/budget/monthBudget";
import { formatCurrency as formatCurrencyDisplay } from "../../utils/currency";
import { CategoryModal } from "../forms/CategoryModal";
import { ConfirmModal } from "../common/ConfirmModal";
import { Text, makeStyles, useTheme } from "../../theme";
import { CategoryGoalEditor, CategoryGoalRow } from "./CategoryGoalParts";
import { AppButton, IconButton } from "../common/AppButton";
import { EmptyState } from "../common/EmptyState";
import { SkeletonRows } from "../common/Skeleton";
import { useLoadingPlaceholder } from "../../hooks/useLoadingPlaceholder";

interface CategoryBudgetsCardProps {
  items: CategoryBudgetItem[];
  /** Orçamento total do mês, para mostrar quanto ficou fora das metas. */
  budget: number | null;
  isLoading: boolean;
  onSaveGoal: (category: string, amount: number, repeat: boolean) => void;
  /** Tira a meta da categoria no mês mostrado (a categoria e os gastos continuam). */
  onRemoveGoal: (category: string) => void;
  onCategoryCreated: () => Promise<void> | void;
  onDeleteCategory: (id: number) => void;
  formatCurrency: (val: string) => string;
}

/** "R$ 300,00 gastos em 2 categorias" ou, sem gastos, só quantas são. */
function withoutGoalSummary(items: CategoryBudgetItem[]): string {
  const withSpending = items.filter((item) => item.spent > 0);
  const count = (total: number) => `${total} ${total === 1 ? "categoria" : "categorias"}`;
  if (withSpending.length === 0) return `${count(items.length)}, sem gastos no mês`;
  const spent = withSpending.reduce((sum, item) => sum + item.spent, 0);
  return `${formatCurrencyDisplay(spent)} gastos em ${count(withSpending.length)}`;
}

/** As metas por categoria: uma linha por categoria, e o toque nela abre o ajuste ali mesmo. */
export function CategoryBudgetsCard({
  items,
  budget,
  isLoading,
  onSaveGoal,
  onRemoveGoal,
  onCategoryCreated,
  onDeleteCategory,
  formatCurrency,
}: CategoryBudgetsCardProps) {
  const { colors } = useTheme();
  const styles = useDashboardStyles();
  const rowStyles = useRowStyles();
  const showPlaceholder = useLoadingPlaceholder(isLoading, items.length > 0);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [draftAmount, setDraftAmount] = useState("");
  const [isWithoutGoalOpen, setIsWithoutGoalOpen] = useState(false);
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [categoryToDelete, setCategoryToDelete] =
    useState<CategoryBudgetItem | null>(null);
  const [goalToRemove, setGoalToRemove] = useState<CategoryBudgetItem | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  // Sem meta ainda, o padrão é repetir: é o jeito mais comum de usar (a maioria dos gastos se repete todo mês).
  const [draftRepeat, setDraftRepeat] = useState(true);

  const startEditing = (item: CategoryBudgetItem) => {
    setEditError(null);
    setEditingCategory(item.category);
    const cents = item.goal ? Math.round(item.goal * 100).toString() : "";
    setDraftAmount(cents ? formatCurrency(cents) : "");
    setDraftRepeat(item.goal !== null ? item.repeatMonthly : true);
  };

  const handleSave = (item: CategoryBudgetItem) => {
    const numericValue = Number(
      draftAmount.replace(/\./g, "").replace(",", "."),
    );
    if (isNaN(numericValue) || numericValue <= 0) {
      // Antes um valor vazio fechava o editor em silêncio, sem salvar nem avisar.
      setEditError(
        item.goal !== null && item.goal > 0
          ? 'Digite um valor maior que zero, ou use "Remover meta".'
          : "Digite o valor da meta.",
      );
      return;
    }
    onSaveGoal(item.category, numericValue, draftRepeat);
    setEditError(null);
    setEditingCategory(null);
    setDraftAmount("");
  };

  const handleCategoryCreated = async (categoryName: string) => {
    setIsAddCategoryOpen(false);
    await onCategoryCreated();
    setEditError(null);
    setEditingCategory(categoryName);
    setDraftAmount("");
    setDraftRepeat(true);
  };

  const { withGoal, withoutGoal } = splitByGoal(items);
  const free = unassignedBudget(budget, items);
  // Sem nenhuma meta ainda, ou com uma delas sendo criada, a lista aparece sem precisar do "Ver".
  const showWithoutGoal =
    isWithoutGoalOpen || withGoal.length === 0 || withoutGoal.some((item) => item.category === editingCategory);

  const renderRow = (item: CategoryBudgetItem) => {
    const isEditing = editingCategory === item.category;
    return (
      <View key={item.category} style={rowStyles.row}>
        <CategoryGoalRow
          item={item}
          isOpen={isEditing}
          onPress={() => (isEditing ? setEditingCategory(null) : startEditing(item))}
        />
        {isEditing ? (
          <CategoryGoalEditor
            category={item.category}
            hasGoal={item.goal !== null && item.goal > 0}
            draftAmount={draftAmount}
            onChangeAmount={(text) => {
              setEditError(null);
              setDraftAmount(formatCurrency(text));
            }}
            onSave={() => handleSave(item)}
            repeat={draftRepeat}
            onToggleRepeat={() => setDraftRepeat((current) => !current)}
            error={editError}
            onRemoveGoal={() => setGoalToRemove(item)}
            onDeleteCategory={item.id !== null ? () => setCategoryToDelete(item) : undefined}
          />
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.chartTitle}>Categorias</Text>
          <Text style={styles.chartSubtitle}>
            {withGoal.length > 1 ? "Mais perto do limite primeiro · toque para ajustar" : "Toque numa categoria para definir a meta"}
          </Text>
        </View>

        <IconButton icon="add" onPress={() => setIsAddCategoryOpen(true)} accessibilityLabel="Nova categoria de despesa" />
      </View>

      {free !== null ? (
        <Text style={[rowStyles.free, { color: free < 0 ? colors.expense : colors.accent }]}>
          {free < 0
            ? `As metas passam ${formatCurrencyDisplay(-free)} do orçamento total`
            : free === 0
              ? "Todo o orçamento está nas metas"
              : `${formatCurrencyDisplay(free)} livres, fora das metas`}
        </Text>
      ) : null}

      <View>
        {showPlaceholder ? (
          <SkeletonRows count={3} />
        ) : items.length === 0 ? (
          <EmptyState
            compact
            icon="pricetags-outline"
            title="Nenhuma categoria de despesa"
            message="Crie categorias de despesa para poder definir metas."
            actionLabel="Criar categoria"
            onAction={() => setIsAddCategoryOpen(true)}
          />
        ) : (
          <>
            {withGoal.map(renderRow)}
            {withGoal.length > 0 && withoutGoal.length > 0 ? (
              <View style={rowStyles.group}>
                <View style={rowStyles.text}>
                  <Text style={rowStyles.name}>Sem meta</Text>
                  <Text style={rowStyles.detail}>{withoutGoalSummary(withoutGoal)}</Text>
                </View>
                <AppButton
                  size="sm"
                  label={showWithoutGoal ? "Esconder" : "Ver"}
                  onPress={() => {
                    setEditingCategory(null);
                    setIsWithoutGoalOpen(!showWithoutGoal);
                  }}
                  accessibilityLabel={showWithoutGoal ? "Esconder as categorias sem meta" : "Ver as categorias sem meta"}
                />
              </View>
            ) : null}
            {showWithoutGoal ? withoutGoal.map(renderRow) : null}
          </>
        )}
      </View>

      <CategoryModal
        visible={isAddCategoryOpen}
        onClose={() => setIsAddCategoryOpen(false)}
        transactionType="expense"
        lockType
        onSave={(categoryName) => {
          handleCategoryCreated(categoryName);
        }}
      />

      <ConfirmModal
        visible={!!goalToRemove}
        title="Remover meta"
        message={
          goalToRemove
            ? `Remover a meta de "${goalToRemove.category}"? A categoria e os gastos continuam; só a meta some, deste mês em diante.`
            : ""
        }
        confirmLabel="Remover"
        destructive
        onCancel={() => setGoalToRemove(null)}
        onConfirm={() => {
          if (goalToRemove) onRemoveGoal(goalToRemove.category);
          setEditingCategory(null);
          setGoalToRemove(null);
        }}
      />

      <ConfirmModal
        visible={!!categoryToDelete}
        title="Excluir categoria"
        message={
          categoryToDelete
            ? `Excluir a categoria "${categoryToDelete.category}"? As transações e metas já registradas com ela continuam existindo, só deixam de aparecer atreladas a essa categoria.`
            : ""
        }
        confirmLabel="Excluir"
        destructive
        onCancel={() => setCategoryToDelete(null)}
        onConfirm={() => {
          if (categoryToDelete?.id !== null && categoryToDelete?.id !== undefined) {
            onDeleteCategory(categoryToDelete.id);
          }
          setCategoryToDelete(null);
        }}
      />
    </View>
  );
}

const useRowStyles = makeStyles(({ colors }) => ({
  free: { fontSize: 13, fontWeight: "600", marginBottom: 8 },
  row: { borderTopWidth: 1, borderTopColor: colors.border },
  group: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
  detail: { color: colors.textMuted, fontSize: 12 },
}));
