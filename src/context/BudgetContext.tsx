import { createContext, useMemo, useState, type ReactNode } from "react";

import { useStableCallback } from "../hooks/useStableCallback";
import { useBudget } from "../hooks/budget/useBudget";
import { useCategoryBudgets, type CategoryBudgetItem } from "../hooks/budget/useCategoryBudgets";
import { dismissMonthPlan } from "../hooks/budget/useMonthPlan";
import { useMonthComparison } from "../hooks/useMonthComparison";
import { setGoalsForMonthOnly } from "../database/categoryBudgets";
import type { CoverSuggestion } from "../utils/budget/monthBudget";
import type { MonthPlan, MonthPlanResult, PlanMonth } from "../utils/budget/monthPlan";
import { formatShortCurrency } from "../utils/currency";
import { logError } from "../utils/logger";
import { useAccountFilter } from "./AccountFilterContext";
import { useAlert } from "./AlertContext";
import { usePeriod } from "./PeriodContext";
import { useTransactionsData } from "./TransactionsContext";
import { useRequiredContext } from "./useRequiredContext";

type BudgetHook = ReturnType<typeof useBudget>;
type CategoryBudgetsHook = ReturnType<typeof useCategoryBudgets>;
type ComparisonHook = ReturnType<typeof useMonthComparison>;

/** O que está sendo digitado no cartão de valor: o total do mês ou a meta de uma categoria. */
export type AmountEditor = { kind: "total" } | { kind: "goal"; category: string };

/** Orçamento do mês, metas por categoria e comparativo com o mês anterior. */
interface BudgetData {
  budget: BudgetHook["budget"];
  /** Gasto do mês em todas as contas: o orçamento é um só, então não muda com a conta em foco. */
  budgetSpent: number;
  updateBudget: BudgetHook["updateBudget"];
  /** Cartão de valor aberto (desenhado pela moldura, por cima da tela inteira); null = fechado. */
  amountEditor: AmountEditor | null;
  setAmountEditor: (editor: AmountEditor | null) => void;
  categoryBudgets: CategoryBudgetsHook["categoryBudgets"];
  isLoadingCategoryBudgets: boolean;
  saveCategoryGoal: CategoryBudgetsHook["saveCategoryGoal"];
  removeCategoryGoal: CategoryBudgetsHook["removeCategoryGoal"];
  /** Cobre uma categoria que passou com a sobra de outra, só neste mês, e oferece "Desfazer". */
  handleCoverCategory: (item: CategoryBudgetItem, suggestion: CoverSuggestion) => Promise<void>;
  refreshCategoryBudgets: CategoryBudgetsHook["refreshCategoryBudgets"];
  /** Tela de montar o mês aberta (desenhada pela moldura); null = fechada. */
  monthPlan: MonthPlan | null;
  setMonthPlan: (plan: MonthPlan | null) => void;
  /** Muda quando um mês é montado, desfeito ou dispensado: o convite confere de novo se ainda faz sentido. */
  monthPlanRevision: number;
  /** Grava o total e as metas só naquele mês, com "Desfazer". */
  handleUseMonthPlan: (target: PlanMonth, result: MonthPlanResult) => Promise<void>;
  handleDismissMonthPlan: (target: PlanMonth) => Promise<void>;
  comparison: ComparisonHook["comparison"];
  isLoadingComparison: boolean;
}

/** Excluir categoria, com identidade fixa: o formulário de transação usa isso sem acompanhar os dados do orçamento. */
interface BudgetActions {
  handleDeleteCategory: (id: number) => Promise<void>;
}

const BudgetDataContext = createContext<BudgetData | null>(null);
const BudgetActionsContext = createContext<BudgetActions | null>(null);

export function BudgetProvider({ children }: { children: ReactNode }) {
  const { selectedMonth, selectedYear } = usePeriod();
  const { selectedAccount } = useAccountFilter();
  const { transactions, monthExpenses } = useTransactionsData();
  const { showAlert, showToast } = useAlert();

  const [amountEditor, setAmountEditor] = useState<AmountEditor | null>(null);
  const [monthPlan, setMonthPlan] = useState<MonthPlan | null>(null);
  const [monthPlanRevision, setMonthPlanRevision] = useState(0);
  const { budget, updateBudget, refreshBudget } = useBudget(selectedMonth, selectedYear);

  const {
    categoryBudgets,
    isLoadingCategoryBudgets,
    saveCategoryGoal,
    removeCategoryGoal,
    coverCategory,
    removeCategory,
    refreshCategoryBudgets,
  } = useCategoryBudgets(selectedMonth, selectedYear, monthExpenses);

  const { comparison, isLoadingComparison } = useMonthComparison(
    selectedMonth,
    selectedYear,
    transactions,
    selectedAccount,
  );

  // O "Desfazer" pode ser tocado depois de trocar de mês: usa sempre a releitura do mês que está na tela.
  const refreshShown = useStableCallback(refreshCategoryBudgets);
  const handleCoverCategory = async (item: CategoryBudgetItem, suggestion: CoverSuggestion) => {
    const failed = (error: unknown) => {
      logError("Erro ao cobrir a categoria:", error);
      showAlert("Erro", "Não foi possível mudar as metas.");
    };
    try {
      const undo = await coverCategory(item, suggestion);
      showToast(
        `${formatShortCurrency(suggestion.amount)} de ${suggestion.donor.category} foram para ${item.category}`,
        () => void undo().then(refreshShown).catch(failed),
      );
    } catch (error) {
      failed(error);
    }
  };

  const refreshPlanned = useStableCallback(async () => {
    setMonthPlanRevision((current) => current + 1);
    await Promise.all([refreshBudget(), refreshCategoryBudgets()]);
  });
  const handleUseMonthPlan = async (target: PlanMonth, { total, goals }: MonthPlanResult) => {
    const failed = (error: unknown) => {
      logError("Erro ao montar o orçamento do mês:", error);
      showAlert("Erro", "Não foi possível salvar o orçamento.");
    };
    try {
      const undo = await setGoalsForMonthOnly(goals, target.month, target.year, total);
      await refreshPlanned();
      showToast(`Orçamento de ${target.name.toLowerCase()} pronto`, () => void undo().then(refreshPlanned).catch(failed));
    } catch (error) {
      failed(error);
    }
  };
  const handleDismissMonthPlan = async (target: PlanMonth) => {
    try {
      await dismissMonthPlan(target);
      setMonthPlanRevision((current) => current + 1);
    } catch (error) {
      logError("Erro ao dispensar o convite do mês:", error);
    }
  };

  const handleDeleteCategory = useStableCallback(async (id: number) => {
    try {
      await removeCategory(id);
      showAlert("Sucesso", "Categoria excluída com sucesso.");
    } catch (error) {
      logError("Erro ao excluir categoria:", error);
      showAlert("Erro", "Não foi possível excluir a categoria.");
    }
  });
  const actions = useMemo(
    () => ({ handleDeleteCategory }),
    [handleDeleteCategory],
  );

  const data: BudgetData = {
    budget,
    budgetSpent: monthExpenses.reduce((sum, item) => sum + item.amount, 0),
    updateBudget,
    amountEditor,
    setAmountEditor,
    categoryBudgets,
    isLoadingCategoryBudgets,
    saveCategoryGoal,
    removeCategoryGoal,
    handleCoverCategory,
    refreshCategoryBudgets,
    monthPlan,
    setMonthPlan,
    monthPlanRevision,
    handleUseMonthPlan,
    handleDismissMonthPlan,
    comparison,
    isLoadingComparison,
  };

  return (
    <BudgetActionsContext.Provider value={actions}>
      <BudgetDataContext.Provider value={data}>
        {children}
      </BudgetDataContext.Provider>
    </BudgetActionsContext.Provider>
  );
}

export function useBudgetData() {
  return useRequiredContext(
    BudgetDataContext,
    "useBudgetData",
    "BudgetProvider",
  );
}

export function useBudgetActions() {
  return useRequiredContext(
    BudgetActionsContext,
    "useBudgetActions",
    "BudgetProvider",
  );
}
