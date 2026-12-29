import { useBudgetData } from "../../context/BudgetContext";
import { usePeriod, useToday } from "../../context/PeriodContext";
import { useMonthPlan } from "../../hooks/budget/useMonthPlan";
import { monthToPlan } from "../../utils/budget/monthPlan";
import { getMonthNumber } from "../../utils/dates";
import { MonthPlanNotice } from "../budget/MonthPlanNotice";
import { MonthPlanSheet } from "../budget/MonthPlanSheet";

/** O convite no topo do Orçamento; só aparece olhando o mês atual ou o que falta montar. */
export function MonthPlanNoticeContainer() {
  const { selectedMonth, selectedYear } = usePeriod();
  const { currentDay, currentMonthNum, currentYearStr } = useToday();
  const { budget, categoryBudgets, monthPlanRevision, setMonthPlan, handleDismissMonthPlan } = useBudgetData();
  const target = monthToPlan({ day: currentDay, month: currentMonthNum, year: currentYearStr });
  // Definir o total à mão resolve o mês mostrado; gastos novos mudam as sugestões.
  const plan = useMonthPlan(target, { data: categoryBudgets, revision: monthPlanRevision });

  const shown = `${getMonthNumber(selectedMonth)}/${selectedYear}`;
  const isTarget = shown === `${target.month}/${target.year}`;
  if (!plan || (isTarget && budget !== null && budget > 0)) return null;
  if (!isTarget && shown !== `${currentMonthNum}/${currentYearStr}`) return null;
  return <MonthPlanNotice target={plan.target} onOpen={() => setMonthPlan(plan)} onDismiss={() => void handleDismissMonthPlan(plan.target)} />;
}

/** A tela de montar o mês, desenhada pela moldura do painel, por cima da tela inteira. */
export function MonthPlanSheetContainer() {
  const { monthPlan, setMonthPlan, handleUseMonthPlan, handleDismissMonthPlan } = useBudgetData();
  if (!monthPlan) return null;
  const close = () => setMonthPlan(null);
  return (
    <MonthPlanSheet
      plan={monthPlan}
      onClose={close}
      onDismiss={() => {
        close();
        void handleDismissMonthPlan(monthPlan.target);
      }}
      onUse={(result) => {
        close();
        void handleUseMonthPlan(monthPlan.target, result);
      }}
    />
  );
}
