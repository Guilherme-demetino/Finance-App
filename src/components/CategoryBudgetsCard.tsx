import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import type { CategoryBudgetItem } from "../hooks/useCategoryBudgets";
import { useDashboardStyles } from "../styles/dashboardStyles";
import { formatCurrency as formatCurrencyDisplay } from "../utils/currency";
import { CategoryModal } from "./forms/CategoryModal";
import { ConfirmModal } from "./ConfirmModal";
import { GoalEditButton } from "./GoalEditButton";
import { Text, useTheme } from "../theme";
import { CategoryGoalEditor, CategoryGoalProgress } from "./CategoryGoalParts";
import { EmptyState } from "./EmptyState";
import { SkeletonRows } from "./Skeleton";
import { useLoadingPlaceholder } from "../hooks/useLoadingPlaceholder";

interface CategoryBudgetsCardProps {
  items: CategoryBudgetItem[];
  isLoading: boolean;
  onSaveGoal: (category: string, amount: number, repeat: boolean) => void;
  /** Tira a meta da categoria no mês mostrado (a categoria e os gastos continuam). */
  onRemoveGoal: (category: string) => void;
  onCategoryCreated: () => Promise<void> | void;
  onDeleteCategory: (id: number) => void;
  formatCurrency: (val: string) => string;
}

export function CategoryBudgetsCard({
  items,
  isLoading,
  onSaveGoal,
  onRemoveGoal,
  onCategoryCreated,
  onDeleteCategory,
  formatCurrency,
}: CategoryBudgetsCardProps) {
  const { colors } = useTheme();
  const styles = useDashboardStyles();
  const showPlaceholder = useLoadingPlaceholder(isLoading, items.length > 0);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [draftAmount, setDraftAmount] = useState("");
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

  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.chartTitle}>Metas por categoria</Text>
          <Text style={styles.chartSubtitle}>
            Defina quanto pretende gastar em cada categoria
          </Text>
        </View>

        <TouchableOpacity
          style={{
            backgroundColor: colors.surfaceAlt,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 20,
            width: 40,
            height: 40,
            justifyContent: "center",
            alignItems: "center",
          }}
          onPress={() => setIsAddCategoryOpen(true)}
        >
          <Ionicons name="add" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <View style={{ marginTop: 12, gap: 18 }}>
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
          items.map((item) => {
            const isEditing = editingCategory === item.category;
            const hasGoal = item.goal !== null && item.goal > 0;

            return (
              <View key={item.category}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 8,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      flex: 1,
                    }}
                  >
                    <View
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 5,
                        backgroundColor: item.color,
                      }}
                    />
                    <Text
                      style={{
                        color: colors.textPrimary,
                        fontSize: 14,
                        fontWeight: "600",
                      }}
                      numberOfLines={1}
                    >
                      {item.category}
                    </Text>
                  </View>

                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {item.id !== null && (
                      <TouchableOpacity
                        onPress={() => setCategoryToDelete(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Excluir categoria ${item.category}`}
                        style={{
                          backgroundColor: colors.surfaceAlt,
                          borderWidth: 1,
                          borderColor: colors.border,
                          borderRadius: 8,
                          width: 30,
                          height: 30,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={15}
                          color={colors.expense}
                        />
                      </TouchableOpacity>
                    )}

                    <GoalEditButton
                      label={
                        isEditing
                          ? `Fechar a edição da meta de ${item.category}`
                          : `Editar meta de ${item.category}`
                      }
                      isOpen={isEditing}
                      onPress={() =>
                        isEditing ? setEditingCategory(null) : startEditing(item)
                      }
                    />
                  </View>
                </View>

                {isEditing ? (
                  <CategoryGoalEditor
                    category={item.category}
                    hasGoal={hasGoal}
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
                  />
                ) : hasGoal ? (
                  <CategoryGoalProgress item={item} />
                ) : (
                  <TouchableOpacity
                    onPress={() => startEditing(item)}
                    style={{
                      paddingVertical: 10,
                      borderWidth: 1,
                      borderColor: colors.surfaceAlt,
                      borderStyle: "dashed",
                      borderRadius: 10,
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                      {item.spent > 0
                        ? `${formatCurrencyDisplay(item.spent)} gastos • toque para definir uma meta`
                        : "Toque para definir uma meta"}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })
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
