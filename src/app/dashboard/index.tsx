import { useState } from "react";
import Animated, {
  useAnimatedScrollHandler,
} from "react-native-reanimated";

import { AccountBalancesCard } from "../../components/overview/AccountBalancesCard";
import { AttentionCard } from "../../components/overview/AttentionCard";
import { BalanceCard } from "../../components/overview/BalanceCard";
import { QuickActions } from "../../components/overview/QuickActions";
import { RecentTransactionsCard } from "../../components/overview/RecentTransactionsCard";
import { SummaryTiles } from "../../components/overview/SummaryTiles";
import { TransferModal } from "../../components/TransferModal";
import { SkeletonCard } from "../../components/common/Skeleton";

import { useBudgetData } from "../../context/BudgetContext";
import { useCardsContext } from "../../context/CardsContext";
import { useDebtsContext } from "../../context/DebtsContext";
import { useScrollY } from "../../context/DashboardUiContext";
import { useTransactionsData, useTransactionsMutations } from "../../context/TransactionsContext";
import { useLoadingPlaceholder } from "../../hooks/useLoadingPlaceholder";
import { useMonthInsights } from "../../hooks/useMonthInsights";
import { useDashboardStyles } from "../../styles/dashboardStyles";
import { buildAlerts } from "../../utils/budget/alerts";

/** Início: o saldo, os atalhos e o que pede atenção; os detalhes ficam na tela de análises. */
export default function DashboardHomeScreen() {
  const styles = useDashboardStyles();
  const {
    totalBalance,
    totalIncome,
    totalExpense,
    transactions,
    isLoadingTransactions,
  } = useTransactionsData();
  const { budget, budgetSpent, categoryBudgets } = useBudgetData();
  const { pendingDebts } = useDebtsContext();
  const { invoiceDues } = useCardsContext();
  const { isCurrentPeriod } = useMonthInsights();
  const { refreshTransactions } = useTransactionsMutations();
  const scrollY = useScrollY();
  const [isTransferOpen, setIsTransferOpen] = useState(false);

  // Blocos cinza só na primeira leitura ou quando a troca de mês demora; salvar um lançamento não pisca.
  const showPlaceholder = useLoadingPlaceholder(isLoadingTransactions, transactions.length > 0);

  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });

  const alerts = buildAlerts({
    budget,
    totalExpense: budgetSpent,
    categories: categoryBudgets,
    pendingDebts,
    invoices: invoiceDues,
    // Avisos de gasto só fazem sentido no mês em curso.
    includeSpendingAlerts: isCurrentPeriod,
  });

  return (
    <Animated.ScrollView
      onScroll={scrollHandler}
      scrollEventThrottle={16}
      contentContainerStyle={[styles.scrollContent, { paddingTop: 10 }]}
    >
      <BalanceCard
        totalBalance={totalBalance}
        totalIncome={totalIncome}
        totalExpense={totalExpense}
        budget={budget}
        budgetSpent={budgetSpent}
        isLoading={showPlaceholder}
      />

      <QuickActions onTransfer={() => setIsTransferOpen(true)} />

      {showPlaceholder ? (
        <>
          <SkeletonCard rows={2} />
          <SkeletonCard rows={3} />
        </>
      ) : (
        <>
          <AttentionCard alerts={alerts} />
          <AccountBalancesCard transactions={transactions} />
          <SummaryTiles />
          <RecentTransactionsCard />
        </>
      )}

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
