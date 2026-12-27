import { useRouter } from "expo-router";
import { useState } from "react";
import Animated, {
  useAnimatedScrollHandler,
} from "react-native-reanimated";

import { AccountBalancesCard } from "../../components/overview/AccountBalancesCard";
import { AlertsCard } from "../../components/overview/AlertsCard";
import { AnnualPanoramaCard } from "../../components/overview/AnnualPanoramaCard";
import { BalanceCard } from "../../components/overview/BalanceCard";
import { GeneralBalanceCard } from "../../components/overview/GeneralBalanceCard";
import { MonthComparisonCard } from "../../components/overview/MonthComparisonCard";
import { MonthProjectionCard } from "../../components/overview/MonthProjectionCard";
import { TransferModal } from "../../components/TransferModal";
import { FinancialHealthContainer } from "../../components/dashboard/FinancialHealthContainer";
import { SkeletonCard } from "../../components/common/Skeleton";
import { MonthBillsCard } from "../../components/monthBills/MonthBillsCard";
import { SubscriptionsCard } from "../../components/subscriptions/SubscriptionsCard";

import { useBudgetData } from "../../context/BudgetContext";
import { useCardsContext } from "../../context/CardsContext";
import { useDebtsContext } from "../../context/DebtsContext";
import { usePanorama, useScrollY } from "../../context/DashboardUiContext";
import { usePeriod } from "../../context/PeriodContext";
import { useTransactionsData, useTransactionsMutations } from "../../context/TransactionsContext";
import { useLoadingPlaceholder } from "../../hooks/useLoadingPlaceholder";
import { useDashboardStyles } from "../../styles/dashboardStyles";
import { buildAlerts } from "../../utils/budget/alerts";
import { MONTH_NAMES } from "../../utils/dates";
import { computeMonthProjection } from "../../utils/monthProjection";

export default function DashboardHomeScreen() {
  const styles = useDashboardStyles();
  const { selectedMonth, selectedYear } = usePeriod();
  const {
    totalBalance,
    totalIncome,
    totalExpense,
    formattedTransactions,
    transactions,
    isLoadingTransactions,
  } = useTransactionsData();
  const { budget, categoryBudgets, comparison, isLoadingComparison } =
    useBudgetData();
  const { pendingDebts } = useDebtsContext();
  const { invoiceDues } = useCardsContext();
  const { openLandscapePanorama } = usePanorama();
  const { refreshTransactions } = useTransactionsMutations();
  const router = useRouter();
  const scrollY = useScrollY();
  const [isTransferOpen, setIsTransferOpen] = useState(false);

  // Blocos cinza só na primeira leitura ou quando a troca de mês demora; salvar um lançamento não pisca.
  const showPlaceholder = useLoadingPlaceholder(isLoadingTransactions, transactions.length > 0);

  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });

  // Previsão e avisos de gasto só fazem sentido no mês em curso.
  const now = new Date();
  const isCurrentPeriod =
    selectedMonth === MONTH_NAMES[now.getMonth()] &&
    selectedYear === String(now.getFullYear());

  const alerts = buildAlerts({
    budget,
    totalExpense,
    categories: categoryBudgets,
    pendingDebts,
    invoices: invoiceDues,
    includeSpendingAlerts: isCurrentPeriod,
  });
  // Transferência entre contas não é receita nem despesa de verdade: fora da projeção do saldo.
  const projection = isCurrentPeriod
    ? computeMonthProjection(transactions.filter((item) => !item.transfer_group_id))
    : null;

  return (
    <Animated.ScrollView
      onScroll={scrollHandler}
      scrollEventThrottle={16}
      contentContainerStyle={[styles.scrollContent, { paddingTop: 10 }]}
    >
      <AlertsCard alerts={alerts} onOpen={(screen) => router.navigate(`/dashboard/${screen}`)} />

      <BalanceCard
        totalBalance={totalBalance}
        totalIncome={totalIncome}
        totalExpense={totalExpense}
        budget={budget}
        isLoading={showPlaceholder}
      />

      <MonthBillsCard />

      <AccountBalancesCard transactions={transactions} onTransfer={() => setIsTransferOpen(true)} />

      <FinancialHealthContainer />

      <SubscriptionsCard />

      {projection ? <MonthProjectionCard projection={projection} /> : null}

      {showPlaceholder ? (
        <SkeletonCard rows={4} />
      ) : (
        <GeneralBalanceCard
          totalIncome={totalIncome}
          totalExpense={totalExpense}
          transactions={formattedTransactions}
        />
      )}

      <MonthComparisonCard
        comparison={comparison}
        isLoading={isLoadingComparison}
        selectedMonth={selectedMonth}
      />

      <AnnualPanoramaCard onPress={openLandscapePanorama} />

      <TransferModal
        visible={isTransferOpen}
        onClose={() => setIsTransferOpen(false)}
        onDone={() => {
          setIsTransferOpen(false);
          void refreshTransactions();
        }}
      />
    </Animated.ScrollView>
  );
}
