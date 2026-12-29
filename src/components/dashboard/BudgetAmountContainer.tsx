import { useState } from "react";
import { View } from "react-native";

import { useBudgetActions, useBudgetData } from "../../context/BudgetContext";
import type { CategoryBudgetItem } from "../../hooks/budget/useCategoryBudgets";
import { makeStyles } from "../../theme";
import { formatShortCurrency } from "../../utils/currency";
import { DeleteCategoryConfirm } from "../budget/DeleteCategoryConfirm";
import { AmountSheet } from "../forms/AmountSheet";
import { Pill } from "../forms/Pill";

/** "Gastou R$ 300 · resta R$ 200": o que o valor digitado significa para o mês. */
function spentHint(value: number, spent: number): string {
  if (value <= 0) return spent > 0 ? `Gastou ${formatShortCurrency(spent)} neste mês` : "Digite o valor";
  const left = Math.round((value - spent) * 100) / 100;
  if (spent <= 0) return "Sem gastos no mês";
  return `Gastou ${formatShortCurrency(spent)} · ${left < 0 ? "passa" : "resta"} ${formatShortCurrency(Math.abs(left))}`;
}

/** Os cartões de valor do Orçamento (total do mês e meta de uma categoria), por cima da tela inteira. */
export function BudgetAmountContainer() {
  const { amountEditor, setAmountEditor, budget, budgetSpent, updateBudget, categoryBudgets, saveCategoryGoal } = useBudgetData();
  const close = () => setAmountEditor(null);

  if (!amountEditor) return null;
  if (amountEditor.kind === "total") {
    return (
      <AmountSheet
        title="Orçamento do mês"
        initial={budget}
        hint={(value) => spentHint(value, budgetSpent)}
        action="Salvar"
        actionLabel="Salvar orçamento total"
        onSave={(value) => {
          close();
          void updateBudget(value);
        }}
        onClose={close}
      />
    );
  }
  const item = categoryBudgets.find((row) => row.category === amountEditor.category);
  if (!item) return null;
  return (
    <GoalSheet
      key={item.category}
      item={item}
      onSave={(value, repeat) => {
        close();
        void saveCategoryGoal(item.category, value, repeat);
      }}
      onClose={close}
    />
  );
}

interface GoalSheetProps {
  item: CategoryBudgetItem;
  onSave: (value: number, repeat: boolean) => void;
  onClose: () => void;
}

function GoalSheet({ item, onSave, onClose }: GoalSheetProps) {
  const styles = useStyles();
  const { handleDeleteCategory } = useBudgetActions();
  const { id, category, goal, average, spent } = item;
  const hasGoal = goal !== null && goal > 0;
  // Sem meta ainda, o padrão é repetir: a maioria dos gastos se repete todo mês.
  const [repeat, setRepeat] = useState(hasGoal ? item.repeatMonthly : true);
  const [isDeleting, setIsDeleting] = useState(false);

  return (
    <>
      <AmountSheet
        title={`Meta de ${category}`}
        initial={goal}
        hint={(value) => spentHint(value, spent)}
        action="Salvar"
        actionLabel={`Salvar meta de ${category}`}
        onSave={(value) => onSave(value, repeat)}
        onClose={onClose}
      >
        {(setValue) => (
          <View style={styles.pills}>
            {average ? (
              <Pill
                label={`Média: ${formatShortCurrency(average)}`}
                accessibilityLabel={`Usar a média dos últimos 3 meses em ${category}, ${formatShortCurrency(average)}`}
                onPress={() => setValue(average)}
              />
            ) : null}
            <Pill
              label="Repete todo mês"
              icon={repeat ? "checkmark-circle" : "ellipse-outline"}
              highlighted={repeat}
              checked={repeat}
              accessibilityLabel={`Repetir a meta de ${category} todo mês`}
              onPress={() => setRepeat(!repeat)}
            />
            {/* Com meta, o excluir fica no ajuste da linha; sem meta, o toque na linha já abre este cartão. */}
            {!hasGoal && id !== null ? (
              <Pill
                label="Excluir categoria"
                icon="trash-outline"
                accessibilityLabel={`Excluir categoria ${category}`}
                onPress={() => setIsDeleting(true)}
              />
            ) : null}
          </View>
        )}
      </AmountSheet>
      <DeleteCategoryConfirm
        category={isDeleting ? category : null}
        onCancel={() => setIsDeleting(false)}
        onConfirm={() => {
          onClose();
          if (id !== null) void handleDeleteCategory(id);
        }}
      />
    </>
  );
}

const useStyles = makeStyles(() => ({
  pills: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
}));
