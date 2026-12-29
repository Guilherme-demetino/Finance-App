import { useState } from "react";
import { View } from "react-native";

import type { CategoryBudgetItem } from "../../hooks/budget/useCategoryBudgets";
import { useLoadingPlaceholder } from "../../hooks/useLoadingPlaceholder";
import { Text, makeStyles } from "../../theme";
import { coverSuggestion, splitByGoal, unassignedBudget, type CoverSuggestion } from "../../utils/budget/monthBudget";
import { formatShortCurrency } from "../../utils/currency";
import { AppButton, IconButton } from "../common/AppButton";
import { ConfirmModal } from "../common/ConfirmModal";
import { EmptyState } from "../common/EmptyState";
import { SkeletonRows } from "../common/Skeleton";
import { CategoryModal } from "../forms/CategoryModal";
import { BudgetSection } from "./BudgetSection";
import { DeleteCategoryConfirm } from "./DeleteCategoryConfirm";
import { CategoryGoalAdjuster, CategoryGoalRow } from "./CategoryGoalParts";

interface CategoryBudgetsCardProps {
  items: CategoryBudgetItem[];
  /** Orçamento total do mês, para mostrar quanto ficou fora das metas. */
  budget: number | null;
  isLoading: boolean;
  onSaveGoal: (category: string, amount: number, repeat: boolean) => void;
  /** Abre o cartão de valor da categoria. */
  onTypeGoal: (category: string) => void;
  /** Tira a meta da categoria no mês mostrado (a categoria e os gastos continuam). */
  onRemoveGoal: (category: string) => void;
  /** Cobre o que passou com a sobra de outra categoria, só no mês mostrado. */
  onCover: (item: CategoryBudgetItem, suggestion: CoverSuggestion) => void;
  onCategoryCreated: () => Promise<void> | void;
  onDeleteCategory: (id: number) => void;
}

/** "R$ 300 gastos em 2 categorias" ou, sem gastos, só quantas são. */
function withoutGoalSummary(items: CategoryBudgetItem[]): string {
  const withSpending = items.filter((item) => item.spent > 0);
  const count = (total: number) => `${total} ${total === 1 ? "categoria" : "categorias"}`;
  if (withSpending.length === 0) return `${count(items.length)}, sem gastos no mês`;
  const spent = withSpending.reduce((sum, item) => sum + item.spent, 0);
  return `${formatShortCurrency(spent)} em ${count(withSpending.length)}`;
}

/** Etiqueta do título: o que o orçamento ainda tem fora das metas ou, em vermelho, quanto elas passam dele. */
function FreeBadge({ free }: { free: number }) {
  const styles = useStyles();
  const over = free < 0;
  return (
    <View style={[styles.badge, over && styles.badgeOver]}>
      <Text style={[styles.badgeText, over && styles.badgeTextOver]}>
        {over ? `Metas passam ${formatShortCurrency(-free)}` : `${formatShortCurrency(free)} livres`}
      </Text>
    </View>
  );
}

/** As metas por categoria: uma linha por categoria, e o toque nela abre o ajuste ali mesmo. */
export function CategoryBudgetsCard({
  items,
  budget,
  isLoading,
  onSaveGoal,
  onTypeGoal,
  onRemoveGoal,
  onCover,
  onCategoryCreated,
  onDeleteCategory,
}: CategoryBudgetsCardProps) {
  const styles = useStyles();
  const showPlaceholder = useLoadingPlaceholder(isLoading, items.length > 0);
  // `order`: a ordem de quando o ajuste abriu, para a linha não fugir do dedo enquanto a meta muda.
  const [editing, setEditing] = useState<{ category: string; order: string[] } | null>(null);
  const [isWithoutGoalOpen, setIsWithoutGoalOpen] = useState(false);
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState<CategoryBudgetItem | null>(null);
  const [goalToRemove, setGoalToRemove] = useState<CategoryBudgetItem | null>(null);

  const sorted = splitByGoal(items);
  const { withoutGoal } = sorted;
  const position = (item: CategoryBudgetItem) => {
    const index = editing?.order.indexOf(item.category) ?? -1;
    return index === -1 ? Number.MAX_SAFE_INTEGER : index;
  };
  const withGoal = editing ? [...sorted.withGoal].sort((a, b) => position(a) - position(b)) : sorted.withGoal;
  const free = unassignedBudget(budget, items);
  // Sem nenhuma meta ainda, a lista aparece sem precisar do "Ver".
  const showWithoutGoal = isWithoutGoalOpen || withGoal.length === 0;

  const open = (category: string) => setEditing({ category, order: withGoal.map((item) => item.category) });
  const close = () => setEditing(null);
  // Fecha o ajuste ao digitar: ele guarda o valor de antes, e depois de salvar mostraria a meta antiga.
  const typeGoal = (category: string) => {
    close();
    onTypeGoal(category);
  };

  const renderRow = (item: CategoryBudgetItem, index: number) => {
    const isEditing = editing?.category === item.category;
    return (
      <View key={item.category} style={index > 0 && styles.divider}>
        <CategoryGoalRow item={item} isOpen={isEditing} onPress={() => (isEditing ? close() : item.goal ? open(item.category) : typeGoal(item.category))} />
        {isEditing && item.goal ? (
          <CategoryGoalAdjuster
            item={item}
            cover={coverSuggestion(item, items)}
            onCover={(suggestion) => {
              close();
              onCover(item, suggestion);
            }}
            onSave={(amount, repeat) => onSaveGoal(item.category, amount, repeat)}
            onType={() => typeGoal(item.category)}
            onRemoveGoal={() => setGoalToRemove(item)}
            onDeleteCategory={item.id !== null ? () => setCategoryToDelete(item) : undefined}
          />
        ) : null}
      </View>
    );
  };

  return (
    <BudgetSection
      title="Categorias"
      hint={withGoal.length > 1 ? "Mais perto do limite primeiro · toque para ajustar" : "Toque numa categoria para ajustar a meta"}
      right={
        <>
          {free !== null ? <FreeBadge free={free} /> : null}
          <IconButton icon="add" onPress={() => setIsAddCategoryOpen(true)} accessibilityLabel="Nova categoria de despesa" />
        </>
      }
    >
      <View style={styles.card}>
        {showPlaceholder ? (
          <View style={styles.placeholder}>
            <SkeletonRows count={3} />
          </View>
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
              <View style={[styles.group, styles.divider]}>
                <View style={styles.emptyDot} />
                <View style={styles.text}>
                  <Text style={styles.name}>Sem meta</Text>
                  <Text style={styles.detail}>{withoutGoalSummary(withoutGoal)}</Text>
                </View>
                <AppButton
                  size="sm"
                  label={showWithoutGoal ? "Esconder" : "Ver"}
                  onPress={() => {
                    close();
                    setIsWithoutGoalOpen(!showWithoutGoal);
                  }}
                  accessibilityLabel={showWithoutGoal ? "Esconder as categorias sem meta" : "Ver as categorias sem meta"}
                />
              </View>
            ) : null}
            {showWithoutGoal ? withoutGoal.map((item, index) => renderRow(item, withGoal.length + index)) : null}
          </>
        )}
      </View>

      <CategoryModal
        visible={isAddCategoryOpen}
        onClose={() => setIsAddCategoryOpen(false)}
        transactionType="expense"
        lockType
        onSave={async (categoryName) => {
          setIsAddCategoryOpen(false);
          await onCategoryCreated();
          typeGoal(categoryName);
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
          close();
          setGoalToRemove(null);
        }}
      />

      <DeleteCategoryConfirm
        category={categoryToDelete?.category ?? null}
        onCancel={() => setCategoryToDelete(null)}
        onConfirm={() => {
          if (categoryToDelete && categoryToDelete.id !== null) onDeleteCategory(categoryToDelete.id);
          close();
          setCategoryToDelete(null);
        }}
      />
    </BudgetSection>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  placeholder: { paddingVertical: 12 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  group: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  emptyDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: colors.textMuted },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
  detail: { color: colors.textSecondary, fontSize: 12 },
  badge: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: `${colors.accent}26` },
  badgeOver: { backgroundColor: `${colors.expense}26` },
  badgeText: { color: colors.accent, fontSize: 12, fontWeight: "600" },
  badgeTextOver: { color: colors.expense },
}));
