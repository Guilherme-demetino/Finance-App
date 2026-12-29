import Animated, {
  useAnimatedScrollHandler,
} from "react-native-reanimated";

import { CategoryBudgetsCard } from "../../components/budget/CategoryBudgetsCard";
import { MonthlyBudgetCard } from "../../components/budget/MonthlyBudgetCard";
import { SavingsGoalsCard } from "../../components/savings/SavingsGoalsCard";

import { useBudgetActions, useBudgetData } from "../../context/BudgetContext";
import { useAccountFilter } from "../../context/AccountFilterContext";
import { useScrollY } from "../../context/DashboardUiContext";
import { usePeriod, useToday } from "../../context/PeriodContext";
import { useSavingsContext } from "../../context/SavingsContext";
import { useDashboardStyles } from "../../styles/dashboardStyles";
import { monthPace } from "../../utils/budget/monthBudget";
import { formatCurrencyInput } from "../../utils/currency";
import { getMonthNumber } from "../../utils/dates";

export default function DashboardBudgetScreen() {
  const styles = useDashboardStyles();
  const { selectedMonth, selectedYear } = usePeriod();
  const { selectedAccount } = useAccountFilter();
  const { currentDay, currentMonthNum, currentYearStr } = useToday();
  const {
    budget,
    budgetSpent,
    updateBudget,
    categoryBudgets,
    isLoadingCategoryBudgets,
    saveCategoryGoal,
    removeCategoryGoal,
    refreshCategoryBudgets,
  } = useBudgetData();
  const { handleDeleteCategory } = useBudgetActions();
  const {
    savingsGoals,
    isLoadingSavings,
    setIsSavingsModalOpen,
    setDepositGoal,
    setEditingGoal,
    handleDeleteSavingsGoal,
  } = useSavingsContext();
  const scrollY = useScrollY();
  const pace = monthPace(
    { month: getMonthNumber(selectedMonth), year: selectedYear },
    { day: currentDay, month: currentMonthNum, year: currentYearStr },
  );
  // Trocar de mês fecha o que estava sendo editado: senão o valor digitado iria para o outro mês.
  const period = `${selectedMonth}/${selectedYear}`;

  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });

  return (
    <Animated.ScrollView
      onScroll={scrollHandler}
      scrollEventThrottle={16}
      contentContainerStyle={[styles.scrollContent, { paddingTop: 10 }]}
    >
      <MonthlyBudgetCard
        key={`total-${period}`}
        budget={budget}
        spent={budgetSpent}
        pace={pace}
        focusedAccount={selectedAccount}
        onSaveBudget={updateBudget}
      />

      <CategoryBudgetsCard
        key={`categories-${period}`}
        items={categoryBudgets}
        budget={budget}
        isLoading={isLoadingCategoryBudgets}
        onSaveGoal={saveCategoryGoal}
        onRemoveGoal={removeCategoryGoal}
        onCategoryCreated={refreshCategoryBudgets}
        onDeleteCategory={handleDeleteCategory}
        formatCurrency={formatCurrencyInput}
      />

      <SavingsGoalsCard
        goals={savingsGoals}
        isLoading={isLoadingSavings}
        onOpenCreate={() => setIsSavingsModalOpen(true)}
        onOpenDeposit={setDepositGoal}
        onEdit={setEditingGoal}
        onDelete={handleDeleteSavingsGoal}
      />
    </Animated.ScrollView>
  );
}
