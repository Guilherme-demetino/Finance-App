import Animated, {
  useAnimatedScrollHandler,
} from "react-native-reanimated";

import { CategoryBudgetsCard } from "../../components/budget/CategoryBudgetsCard";
import { MonthPlanNoticeContainer } from "../../components/dashboard/MonthPlanContainer";
import { MonthlyBudgetCard } from "../../components/budget/MonthlyBudgetCard";
import { SavingsGoalsCard } from "../../components/savings/SavingsGoalsCard";

import { useBudgetActions, useBudgetData } from "../../context/BudgetContext";
import { useAccountFilter } from "../../context/AccountFilterContext";
import { useScrollY } from "../../context/DashboardUiContext";
import { usePeriod, useToday } from "../../context/PeriodContext";
import { useSavingsContext } from "../../context/SavingsContext";
import { useDashboardStyles } from "../../styles/dashboardStyles";
import { Text, useTheme } from "../../theme";
import { monthPace } from "../../utils/budget/monthBudget";
import { getMonthNumber } from "../../utils/dates";

export default function DashboardBudgetScreen() {
  const styles = useDashboardStyles();
  const { colors } = useTheme();
  const { selectedMonth, selectedYear } = usePeriod();
  const { selectedAccount } = useAccountFilter();
  const { currentDay, currentMonthNum, currentYearStr } = useToday();
  const {
    budget,
    budgetSpent,
    categoryBudgets,
    isLoadingCategoryBudgets,
    saveCategoryGoal,
    removeCategoryGoal,
    handleCoverCategory,
    refreshCategoryBudgets,
    setAmountEditor,
  } = useBudgetData();
  const { handleDeleteCategory } = useBudgetActions();
  const {
    savingsGoals,
    isLoadingSavings,
    setIsSavingsModalOpen,
    setDepositGoal,
    setEditingGoal,
  } = useSavingsContext();
  const scrollY = useScrollY();
  const pace = monthPace(
    { month: getMonthNumber(selectedMonth), year: selectedYear },
    { day: currentDay, month: currentMonthNum, year: currentYearStr },
  );
  // Trocar de mês fecha o que estava sendo editado: senão o ajuste iria para o outro mês.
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
      <Text style={{ color: colors.textPrimary, fontSize: 24, fontWeight: "800", letterSpacing: -0.3, marginBottom: 14 }} accessibilityRole="header">
        Orçamento
      </Text>

      <MonthPlanNoticeContainer />

      <MonthlyBudgetCard
        budget={budget}
        spent={budgetSpent}
        pace={pace}
        focusedAccount={selectedAccount}
        onEditBudget={() => setAmountEditor({ kind: "total" })}
      />

      <CategoryBudgetsCard
        key={`categories-${period}`}
        items={categoryBudgets}
        budget={budget}
        isLoading={isLoadingCategoryBudgets}
        onSaveGoal={saveCategoryGoal}
        onTypeGoal={(category) => setAmountEditor({ kind: "goal", category })}
        onRemoveGoal={removeCategoryGoal}
        onCover={handleCoverCategory}
        onCategoryCreated={refreshCategoryBudgets}
        onDeleteCategory={handleDeleteCategory}
      />

      <SavingsGoalsCard
        goals={savingsGoals}
        isLoading={isLoadingSavings}
        onOpenCreate={() => setIsSavingsModalOpen(true)}
        onOpenDeposit={setDepositGoal}
        onEdit={setEditingGoal}
      />
    </Animated.ScrollView>
  );
}
