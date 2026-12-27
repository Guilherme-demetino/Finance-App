import { useState } from "react";
import Animated, {
  useAnimatedScrollHandler,
} from "react-native-reanimated";

import { ConfirmModal } from "../../components/common/ConfirmModal";
import { AdvancedFiltersModal } from "../../components/transactions/AdvancedFiltersModal";
import { HistoryFiltersBar, HistoryFiltersButton } from "../../components/transactions/HistoryFiltersBar";
import { TransactionsHistoryList } from "../../components/transactions/TransactionsHistoryList";

import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from "../../constants/categories";
import { useAccountFilter } from "../../context/AccountFilterContext";
import { useScrollY } from "../../context/DashboardUiContext";
import { usePeriod } from "../../context/PeriodContext";
import { useTransactionsData } from "../../context/TransactionsContext";
import { useTransactionActions } from "../../context/TransactionFormContext";
import { useAccounts } from "../../hooks/useAccounts";
import { useCategoryNames } from "../../hooks/useCategoryNames";
import { useHistoryRange } from "../../hooks/useHistoryRange";
import { useRememberedState } from "../../hooks/useRememberedState";
import {
  loadLastHistoryFilters,
  loadLastHistoryView,
  saveLastHistoryFilters,
  saveLastHistoryView,
} from "../../services/lastSelectionStorage";
import { useDashboardStyles } from "../../styles/dashboardStyles";
import {
  activeFilterKinds,
  applyHistoryFilters,
  clearFilter,
  DEFAULT_HISTORY_VIEW,
  EMPTY_HISTORY_FILTERS,
  hasActiveFilters,
  summarizeTransactions,
  type HistoryFilters,
  type HistoryView,
} from "../../utils/history/historyFilters";
import { TRASH_RETENTION_DAYS } from "../../utils/trash";

const loadFilters = async () => (await loadLastHistoryFilters()) ?? undefined;

/** O que a lixeira do topo vai apagar: quantas, de qual conta, e para onde vão. */
function describeDeleteAll(items: { transfer_group_id?: string | null }[], account: string | null): string {
  const one = items.length === 1;
  const what = one ? "1 transação" : `${items.length} transações`;
  const where = account ? `da conta ${account}` : "de todas as contas";
  const pairs = account && items.some((item) => item.transfer_group_id) ? " As transferências saem também da outra conta." : "";
  return `${what} ${where} ${one ? "vai" : "vão"} para a Lixeira, onde ${one ? "fica" : "ficam"} por ${TRASH_RETENTION_DAYS} dias.${pairs}`;
}

export default function DashboardHistoryScreen() {
  const styles = useDashboardStyles();
  const {
    formattedTransactions,
    transactions,
    isLoadingTransactions,
    handleDeleteTransaction,
    handleDeleteAllTransactions,
    handleDeleteSeriesFromId,
    handleDeleteSeries,
    handleDeleteTransferGroup,
  } = useTransactionsData();
  const scrollY = useScrollY();
  const { selectedAccount } = useAccountFilter();
  const { handleOpenEditTransaction, openNewTransactionModal } = useTransactionActions();

  // A busca e os filtros só afetam esta tela; guardar o estado aqui evita re-renderizar o resto do dashboard a cada tecla.
  // Os filtros, o tipo e a ordem ficam salvos (o app reabre com os últimos usados); a busca por texto não.
  const [searchText, setSearchText] = useState("");
  const [filters, setFilters] = useRememberedState<HistoryFilters>(
    EMPTY_HISTORY_FILTERS,
    loadFilters,
    saveLastHistoryFilters,
  );
  const [view, setView] = useRememberedState<HistoryView>(DEFAULT_HISTORY_VIEW, loadLastHistoryView, saveLastHistoryView);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isDeleteAllOpen, setIsDeleteAllOpen] = useState(false);
  const { selectedMonth, selectedYear } = usePeriod();

  // Com período personalizado a lista vem do banco (pode atravessar meses e anos); sem ele, é o mês do painel.
  // O período personalizado busca direto no banco (todas as contas): a conta em foco é aplicada aqui.
  const range = useHistoryRange(filters.period, transactions);
  const registeredCategories = useCategoryNames(transactions);
  const { options: registeredAccounts } = useAccounts();
  const periodSource = filters.period ? range.items : formattedTransactions;
  const source = selectedAccount
    ? periodSource.filter((item) => item.account === selectedAccount)
    : periodSource;

  const searchLower = searchText.toLowerCase();
  const visibleTransactions = applyHistoryFilters(
    source.filter(
      (item) =>
        item.description.toLowerCase().includes(searchLower) ||
        (item.category && item.category.toLowerCase().includes(searchLower)),
    ),
    filters,
  );

  // As categorias para marcar: as cadastradas, as padrão do app e as que aparecem nas transações listadas
  // (sem as padrão, não daria para marcar uma categoria que só existe em meses fora do período mostrado).
  const categoryOptions = [
    ...new Map(
      [
        ...registeredCategories,
        ...source.map((item) => item.category ?? ""),
        ...DEFAULT_EXPENSE_CATEGORIES,
        ...DEFAULT_INCOME_CATEGORIES,
      ]
        .filter((name) => name.trim() !== "")
        .map((name) => [name.trim().toLowerCase(), name.trim()] as const),
    ).values(),
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));

  // As contas para marcar: as cadastradas e as que aparecem nas transações listadas (mesma lógica das categorias).
  const accountOptions = [
    ...new Map(
      [...registeredAccounts.map((option) => option.name), ...source.map((item) => item.account ?? "")]
        .filter((name) => name.trim() !== "")
        .map((name) => [name.trim().toLowerCase(), name.trim()] as const),
    ).values(),
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));

  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });

  return (
    <Animated.ScrollView
      onScroll={scrollHandler}
      scrollEventThrottle={16}
      contentContainerStyle={[styles.scrollContent, { paddingTop: 10 }]}
    >
      <TransactionsHistoryList
        transactions={visibleTransactions}
        hasAnyTransactions={transactions.length > 0 || hasActiveFilters(filters)}
        isLoading={filters.period ? range.isLoading : isLoadingTransactions}
        searchText={searchText}
        setSearchText={setSearchText}
        view={view}
        setView={setView}
        hideDeleteAll={hasActiveFilters(filters) || isLoadingTransactions}
        filtersButton={
          <HistoryFiltersButton
            count={activeFilterKinds(filters).length}
            onOpen={() => setIsFiltersOpen(true)}
          />
        }
        filtersBar={
          <HistoryFiltersBar
            showButton={false}
            filters={filters}
            summary={summarizeTransactions(visibleTransactions)}
            hasError={range.hasError}
            onOpen={() => setIsFiltersOpen(true)}
            onClear={(kind) => setFilters(clearFilter(filters, kind))}
            onClearAll={() => setFilters(EMPTY_HISTORY_FILTERS)}
          />
        }
        onEditTransaction={handleOpenEditTransaction}
        onAddTransaction={openNewTransactionModal}
        onClearFilters={() => setFilters(EMPTY_HISTORY_FILTERS)}
        onDeleteTransaction={handleDeleteTransaction}
        onDeleteAll={() => setIsDeleteAllOpen(true)}
        onDeleteSeriesFromHere={handleDeleteSeriesFromId}
        onDeleteSeries={handleDeleteSeries}
        onDeleteTransferGroup={handleDeleteTransferGroup}
      />

      <AdvancedFiltersModal
        visible={isFiltersOpen}
        value={filters}
        categories={categoryOptions}
        accounts={accountOptions}
        onApply={(next) => {
          setFilters(next);
          setIsFiltersOpen(false);
        }}
        onClose={() => setIsFiltersOpen(false)}
      />

      <ConfirmModal
        visible={isDeleteAllOpen}
        title={`Apagar ${selectedMonth.toLowerCase()} de ${selectedYear}?`}
        message={describeDeleteAll(transactions, selectedAccount)}
        confirmLabel="Apagar"
        destructive
        onCancel={() => setIsDeleteAllOpen(false)}
        onConfirm={() => {
          setIsDeleteAllOpen(false);
          void handleDeleteAllTransactions();
        }}
      />
    </Animated.ScrollView>
  );
}
