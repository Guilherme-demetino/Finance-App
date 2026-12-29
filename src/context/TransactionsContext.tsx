import { createContext, useEffect, useMemo, type ReactNode } from "react";

import { purgeExpiredDeletedTransactions } from "../database/transactions";
import { useStableCallback } from "../hooks/useStableCallback";
import { useTransactions } from "../hooks/useTransactions";
import type { DisplayTransaction } from "../types";
import { logError } from "../utils/logger";
import { toDisplayTransaction } from "../utils/transactionDisplay";
import { useAccountFilter } from "./AccountFilterContext";
import { useAlert } from "./AlertContext";
import { usePeriod } from "./PeriodContext";
import { useRequiredContext } from "./useRequiredContext";

type TransactionsHook = ReturnType<typeof useTransactions>;

/** Transações do período e o que se calcula a partir delas. Muda quando os dados carregam ou o período troca. */
interface TransactionsData {
  transactions: TransactionsHook["transactions"];
  /** Despesas do mês em todas as contas, sem transferências: o que o orçamento e as metas somam. */
  monthExpenses: TransactionsHook["monthExpenses"];
  /** Pendentes de qualquer mês, da conta em foco. */
  unpaidTransactions: TransactionsHook["unpaidTransactions"];
  isLoadingTransactions: boolean;
  totalIncome: number;
  totalExpense: number;
  totalBalance: number;
  formattedTransactions: DisplayTransaction[];
  handleDeleteTransaction: (id: string) => Promise<void>;
  /** Marca ou desmarca como paga/recebida; diz se deu certo. */
  handleMarkPaid: (id: number, paid: boolean) => Promise<boolean>;
  handleDeleteAllTransactions: () => Promise<void>;
  handleDeleteSeriesFromId: (groupId: string, fromId: number) => Promise<void>;
  handleDeleteSeries: (groupId: string) => Promise<void>;
  handleDeleteTransferGroup: (transferGroupId: string) => Promise<void>;
  /** A última exclusão (transação, série, transferência ou mês), enquanto ainda dá pra desfazer. */
  pendingUndo: TransactionsHook["pendingUndo"];
  undoDelete: TransactionsHook["undoDelete"];
  dismissUndo: TransactionsHook["dismissUndo"];
}

/** Ações de escrita com identidade fixa: quem só grava (dívidas, formulário) não re-renderiza quando os dados mudam. */
interface TransactionsMutations {
  saveTransaction: TransactionsHook["saveTransaction"];
  refreshTransactions: TransactionsHook["refresh"];
}

const TransactionsDataContext = createContext<TransactionsData | null>(null);
const TransactionsMutationsContext =
  createContext<TransactionsMutations | null>(null);

export function TransactionsProvider({ children }: { children: ReactNode }) {
  const { selectedMonth, selectedYear } = usePeriod();
  const { selectedAccount } = useAccountFilter();
  const { showAlert } = useAlert();

  const {
    transactions,
    monthExpenses,
    unpaidTransactions,
    isLoading: isLoadingTransactions,
    totalIncome,
    totalExpense,
    saveTransaction,
    markPaid,
    removeTransaction,
    removeAllForCurrentPeriod,
    removeSeries,
    removeSeriesFromId,
    removeTransferGroup,
    refresh,
    pendingUndo,
    undoDelete,
    dismissUndo,
  } = useTransactions(selectedMonth, selectedYear, selectedAccount);
  const totalBalance = totalIncome - totalExpense;

  // Uma vez por sessão (ao abrir o painel): limpa da Lixeira quem já passou do prazo. Não precisa relêr nada — são
  // linhas que já estavam escondidas das listas ativas.
  useEffect(() => {
    purgeExpiredDeletedTransactions().catch((error) =>
      logError("Erro ao limpar a Lixeira de transações:", error),
    );
  }, []);

  const stableSaveTransaction = useStableCallback(saveTransaction);
  const stableRefreshTransactions = useStableCallback(refresh);
  const mutations = useMemo(
    () => ({
      saveTransaction: stableSaveTransaction,
      refreshTransactions: stableRefreshTransactions,
    }),
    [stableSaveTransaction, stableRefreshTransactions],
  );

  const formattedTransactions: DisplayTransaction[] = useMemo(
    () => transactions.map(toDisplayTransaction),
    [transactions],
  );

  // Sem alerta de sucesso nas exclusões: quem avisa é o snackbar de "Desfazer" (ver SnackbarContainer).
  const handleDeleteTransaction = async (id: string) => {
    try {
      await removeTransaction(Number(id));
    } catch (error) {
      logError("Erro ao excluir transação:", error);
      showAlert("Erro", "Não foi possível excluir a transação.");
    }
  };

  const handleMarkPaid = async (id: number, paid: boolean) => {
    try {
      await markPaid(id, paid);
      return true;
    } catch (error) {
      logError("Erro ao marcar a conta:", error);
      showAlert("Erro", "Não foi possível marcar a conta.");
      return false;
    }
  };

  const handleDeleteAllTransactions = async () => {
    try {
      await removeAllForCurrentPeriod();
    } catch (error) {
      logError("Erro ao excluir transações:", error);
      showAlert("Erro", "Não foi possível excluir as transações.");
    }
  };

  const handleDeleteSeriesFromId = async (groupId: string, fromId: number) => {
    try {
      await removeSeriesFromId(groupId, fromId);
    } catch (error) {
      logError("Erro ao excluir ocorrências futuras da série:", error);
      showAlert("Erro", "Não foi possível excluir as ocorrências futuras.");
    }
  };

  const handleDeleteSeries = async (groupId: string) => {
    try {
      await removeSeries(groupId);
    } catch (error) {
      logError("Erro ao excluir série:", error);
      showAlert("Erro", "Não foi possível excluir a série.");
    }
  };

  const handleDeleteTransferGroup = async (transferGroupId: string) => {
    try {
      await removeTransferGroup(transferGroupId);
    } catch (error) {
      logError("Erro ao excluir transferência:", error);
      showAlert("Erro", "Não foi possível excluir a transferência.");
    }
  };

  const data: TransactionsData = {
    transactions,
    monthExpenses,
    unpaidTransactions,
    isLoadingTransactions,
    totalIncome,
    totalExpense,
    totalBalance,
    formattedTransactions,
    handleDeleteTransaction,
    handleMarkPaid,
    handleDeleteAllTransactions,
    handleDeleteSeriesFromId,
    handleDeleteSeries,
    handleDeleteTransferGroup,
    pendingUndo,
    undoDelete,
    dismissUndo,
  };

  return (
    <TransactionsMutationsContext.Provider value={mutations}>
      <TransactionsDataContext.Provider value={data}>
        {children}
      </TransactionsDataContext.Provider>
    </TransactionsMutationsContext.Provider>
  );
}

export function useTransactionsData() {
  return useRequiredContext(
    TransactionsDataContext,
    "useTransactionsData",
    "TransactionsProvider",
  );
}

export function useTransactionsMutations() {
  return useRequiredContext(
    TransactionsMutationsContext,
    "useTransactionsMutations",
    "TransactionsProvider",
  );
}
