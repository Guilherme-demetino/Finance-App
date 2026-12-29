import { useEffect, useState } from "react";
import { ACCENT_COLORS, CATEGORY_COLORS } from "../constants/colors";
import { getAllCategories } from "../database/categories";
import {
  createInstallmentTransactions,
  createRecurringTransactions,
  createTransaction,
  deleteTransaction,
  deleteTransactions,
  deleteTransactionsByGroupId,
  deleteTransactionsFromIdInGroup,
  getTransactionsByYear,
  getUnpaidTransactions,
  restoreTransactions,
  setTransactionPaid,
  TransactionInput,
  updateTransaction,
  updateTransactionAndFollowing,
} from "../database/transactions";
import { deleteTransferGroup } from "../database/transfers";
import type {
  CategoryRow,
  EnrichedTransaction,
  TransactionRepeatMode,
  TransactionRow,
} from "../types";
import { isBudgetExpense } from "../utils/budget/monthBudget";
import { getMonthNumber } from "../utils/dates";
import { logError } from "../utils/logger";
import { notifyCardsChanged } from "../services/cardsEvents";

// Cores padrão para as categorias do sistema (usadas até o usuário criar
// uma categoria customizada com cor própria, que sobrescreve estas).
export const DEFAULT_CATEGORY_COLORS: Record<string, string> = {
  salário: ACCENT_COLORS.income,
  investimentos: ACCENT_COLORS.accent,
  pix: CATEGORY_COLORS.categoryCyan,
  alimentação: CATEGORY_COLORS.categoryOrange,
  transporte: CATEGORY_COLORS.categoryPurple,
  lazer: CATEGORY_COLORS.categoryPink,
  moradia: CATEGORY_COLORS.categoryAmber,
  saúde: ACCENT_COLORS.expense,
  outros: CATEGORY_COLORS.categoryNeutral,
};

interface PeriodData {
  transactions: EnrichedTransaction[];
  /** Despesas do mês em todas as contas, sem transferências (orçamento e metas não seguem a conta em foco). */
  monthExpenses: EnrichedTransaction[];
  /** Pendentes de todos os meses (o cartão "Precisa de atenção" não depende do mês mostrado). */
  unpaidTransactions: TransactionRow[];
  totalIncome: number;
  totalExpense: number;
}

/** Junta a cor da categoria (a do usuário ou a padrão) a cada transação. */
export function enrichTransactions(
  rawTransactions: TransactionRow[],
  rawCategories: CategoryRow[],
): EnrichedTransaction[] {
  const categoryColorMap: Record<string, string> = {
    ...DEFAULT_CATEGORY_COLORS,
  };
  rawCategories.forEach((cat) => {
    if (cat.name) {
      categoryColorMap[cat.name.trim().toLowerCase()] = cat.color;
    }
  });

  return rawTransactions.map((item) => {
    const catKey = item.category_id
      ? item.category_id.trim().toLowerCase()
      : "";
    return {
      ...item,
      category: item.category_id,
      color: categoryColorMap[catKey] || CATEGORY_COLORS.categoryNeutral,
    };
  });
}

async function loadPeriodData(
  selectedMonth: string,
  selectedYear: string,
  selectedAccount: string | null,
): Promise<PeriodData> {
  const [rawTransactions, rawCategories, unpaidTransactions] = await Promise.all([
    getTransactionsByYear(selectedYear),
    getAllCategories(),
    getUnpaidTransactions(),
  ]);

  const enriched = enrichTransactions(rawTransactions, rawCategories);

  // A consulta já traz só o ano selecionado. Com uma conta em foco, o resto do painel (saldo,
  // gastos por categoria) já enxerga só ela — sem precisar mexer em cada lugar separado.
  const yearTransactions = selectedAccount
    ? enriched.filter((item) => item.account === selectedAccount)
    : enriched;

  const monthNumber = getMonthNumber(selectedMonth);
  const monthTransactions = yearTransactions.filter((item) =>
    item.date.includes(`/${monthNumber}/${selectedYear}`),
  );
  // Transferência entre contas não é receita nem despesa de verdade: conta no saldo de cada conta (por
  // isso continua em "transactions", devolvida sem filtro), mas fica de fora dos totais.
  let income = 0;
  let expense = 0;
  monthTransactions.forEach((item) => {
    if (item.transfer_group_id) return;
    if (item.type === "income") income += item.amount;
    else expense += item.amount;
  });
  return {
    transactions: monthTransactions,
    monthExpenses: enriched.filter(
      (item) => isBudgetExpense(item) && item.date.includes(`/${monthNumber}/${selectedYear}`),
    ),
    unpaidTransactions,
    totalIncome: income,
    totalExpense: expense,
  };
}

/**
 * Busca, filtra por mês/ano e agrega as transações do app. Encapsula o
 * que antes vivia direto na tela do dashboard (fetch + soma + agrupamento
 * mensal para o gráfico anual).
 */
export function useTransactions(
  selectedMonth: string,
  selectedYear: string,
  selectedAccount: string | null = null,
) {
  const [transactions, setTransactions] = useState<EnrichedTransaction[]>([]);
  const [monthExpenses, setMonthExpenses] = useState<EnrichedTransaction[]>([]);
  const [unpaidTransactions, setUnpaidTransactions] = useState<TransactionRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpense, setTotalExpense] = useState(0);
  // A última exclusão (uma transação, uma série ou o mês): dá pra desfazer enquanto isso ficar preenchido.
  const [pendingUndo, setPendingUndo] = useState<{ ids: number[]; message: string } | null>(null);

  const applyPeriodData = (data: PeriodData) => {
    setTransactions(data.transactions);
    setMonthExpenses(data.monthExpenses);
    setUnpaidTransactions(data.unpaidTransactions);
    setTotalIncome(data.totalIncome);
    setTotalExpense(data.totalExpense);
  };

  const refresh = async () => {
    setIsLoading(true);
    try {
      applyPeriodData(await loadPeriodData(selectedMonth, selectedYear, selectedAccount));
    } catch (error) {
      logError("Erro ao buscar transações:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Trocou o período (ou a conta em foco): volta pra "carregando" já nesta
  // renderização, sem setState dentro do effect.
  const period = `${selectedMonth}/${selectedYear}/${selectedAccount ?? ""}`;
  const [loadedPeriod, setLoadedPeriod] = useState(period);
  if (loadedPeriod !== period) {
    setLoadedPeriod(period);
    setIsLoading(true);
  }

  useEffect(() => {
    let cancelled = false;
    loadPeriodData(selectedMonth, selectedYear, selectedAccount)
      .then((data) => {
        if (!cancelled) applyPeriodData(data);
      })
      .catch((error) => logError("Erro ao buscar transações:", error))
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedMonth, selectedYear, selectedAccount]);

  const saveTransaction = async (
    editingId: number | null,
    data: TransactionInput,
    repeatMode: TransactionRepeatMode = { kind: "single" },
  ): Promise<number | null> => {
    let createdId: number | null = null;
    if (editingId) {
      // Editar afeta só essa ocorrência, a não ser que a pessoa peça "esta e as próximas".
      await (repeatMode.kind === "following" ? updateTransactionAndFollowing : updateTransaction)(editingId, data);
    } else if (repeatMode.kind === "recurring") {
      await createRecurringTransactions(data, repeatMode.months);
    } else if (repeatMode.kind === "installment") {
      await createInstallmentTransactions(data, repeatMode.count);
    } else {
      createdId = await createTransaction(data);
    }
    await refresh();
    // Editar uma despesa que é compra de cartão também muda a compra: a tela de cartões relê.
    if (editingId) notifyCardsChanged();
    // Só um lançamento novo e avulso tem um id para devolver (ver o "Desfazer" das dívidas).
    return createdId;
  };

  // Depois de mandar para a Lixeira: relê e oferece "Desfazer".
  const afterDelete = async (ids: number[], message: string) => {
    await refresh();
    notifyCardsChanged();
    setPendingUndo(ids.length > 0 ? { ids, message } : null);
  };
  const countMessage = (ids: number[]) => (ids.length === 1 ? "1 transação excluída" : `${ids.length} transações excluídas`);

  // Apagar despesas que são compras de cartão tira a compra do cartão: a tela de cartões relê.
  // A exclusão tem prazo (Lixeira): guarda o suficiente pra oferecer "Desfazer" logo em seguida.
  const removeTransaction = async (id: number) => {
    const target = transactions.find((item) => item.id === id);
    await deleteTransaction(id);
    await afterDelete(target ? [id] : [], `"${target?.description}" foi excluída`);
  };

  // Só a marca muda (os totais do mês contam tudo o que foi lançado): atualiza a linha sem reler o ano.
  const markPaid = async (id: number, paid: boolean) => {
    await setTransactionPaid(id, paid);
    setTransactions((current) =>
      current.map((item) => (item.id === id ? { ...item, paid: paid ? 1 : 0 } : item)),
    );
    setUnpaidTransactions(await getUnpaidTransactions());
  };

  const undoDelete = async () => {
    if (!pendingUndo) return;
    const { ids } = pendingUndo;
    setPendingUndo(null);
    await restoreTransactions(ids);
    await refresh();
    notifyCardsChanged();
  };

  const dismissUndo = () => setPendingUndo(null);

  /** Só o que está na tela: o mês mostrado e, com uma conta em foco, só ela. */
  const removeAllForCurrentPeriod = async () => {
    const ids = await deleteTransactions(transactions.map((item) => item.id));
    await afterDelete(ids, countMessage(ids));
  };

  const removeSeries = async (groupId: string) => {
    const ids = await deleteTransactionsByGroupId(groupId);
    await afterDelete(ids, countMessage(ids));
  };

  const removeSeriesFromId = async (groupId: string, fromId: number) => {
    const ids = await deleteTransactionsFromIdInGroup(groupId, fromId);
    await afterDelete(ids, countMessage(ids));
  };

  const removeTransferGroup = async (transferGroupId: string) => {
    await afterDelete(await deleteTransferGroup(transferGroupId), "Transferência excluída");
  };

  return {
    transactions,
    monthExpenses,
    unpaidTransactions: selectedAccount
      ? unpaidTransactions.filter((item) => item.account === selectedAccount)
      : unpaidTransactions,
    isLoading,
    totalIncome,
    totalExpense,
    refresh,
    saveTransaction,
    markPaid,
    removeTransaction,
    removeAllForCurrentPeriod,
    removeSeries,
    removeSeriesFromId,
    removeTransferGroup,
    pendingUndo,
    undoDelete,
    dismissUndo,
  };
}
