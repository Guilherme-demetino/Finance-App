import { useBudgetData } from "../context/BudgetContext";
import { useDebtsContext } from "../context/DebtsContext";
import { usePeriod } from "../context/PeriodContext";
import { useTransactionsData } from "../context/TransactionsContext";
import { MONTH_NAMES } from "../utils/dates";
import { computeFinancialHealth, type FinancialHealth } from "../utils/financialHealth";
import { computeMonthProjection, type MonthProjection } from "../utils/monthProjection";

export interface MonthInsights {
  /** O mês mostrado é o atual. */
  isCurrentPeriod: boolean;
  health: FinancialHealth;
  /** Só no mês atual: nos outros não há o que prever. */
  projection: MonthProjection | null;
}

/**
 * Saúde financeira e previsão do mês mostrado, para o resumo do Início e a tela de análises.
 * As dívidas são "de agora", então só entram na nota quando o mês mostrado é o atual.
 */
export function useMonthInsights(): MonthInsights {
  const { selectedMonth, selectedYear } = usePeriod();
  const { transactions, totalIncome, totalExpense } = useTransactionsData();
  const { budget, budgetSpent } = useBudgetData();
  const { pendingDebts } = useDebtsContext();

  const now = new Date();
  const isCurrentPeriod =
    selectedMonth === MONTH_NAMES[now.getMonth()] && selectedYear === String(now.getFullYear());

  return {
    isCurrentPeriod,
    health: computeFinancialHealth({
      income: totalIncome,
      expense: totalExpense,
      budget,
      budgetSpent,
      pendingDebts,
      includeDebts: isCurrentPeriod,
    }),
    // Transferência entre contas não é receita nem despesa de verdade: fora da projeção do saldo.
    projection: isCurrentPeriod ? computeMonthProjection(transactions.filter((item) => !item.transfer_group_id)) : null,
  };
}
