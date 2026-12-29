import { createContext, useState, type ReactNode } from "react";

import type { DebtInput, DebtUpdate } from "../database/debts";
import { useDebts } from "../hooks/useDebts";
import type { DebtRow, TransactionType } from "../types";
import { formatCurrency } from "../utils/currency";
import { DEBT_CATEGORY, debtRemaining } from "../utils/debts";
import { logError } from "../utils/logger";
import { useAlert } from "./AlertContext";
import { useToday } from "./PeriodContext";
import { useTransactionsMutations } from "./TransactionsContext";
import { useRequiredContext } from "./useRequiredContext";

type DebtsHook = ReturnType<typeof useDebts>;

interface DebtsContextValue {
  pendingDebts: DebtsHook["pendingDebts"];
  settledDebts: DebtsHook["settledDebts"];
  totalToReceive: number;
  totalToPay: number;
  isLoadingDebts: boolean;
  isDebtModalOpen: boolean;
  setIsDebtModalOpen: (value: boolean) => void;
  handleAddDebt: (data: DebtInput) => Promise<void>;
  /** A dívida aberta no formulário para corrigir. */
  editingDebt: DebtRow | null;
  setEditingDebt: (debt: DebtRow | null) => void;
  handleEditDebt: (id: number, data: DebtUpdate) => Promise<void>;
  /** A dívida (e a conta já escolhida) esperando a pessoa digitar quanto foi pago. */
  pendingSettleDebt: { debt: DebtRow; account: string } | null;
  requestSettleDebt: (debt: DebtRow, account: string) => void;
  cancelSettleDebt: () => void;
  /** Sem valor, quita o que falta; com um valor menor, registra só essa parte. O aviso oferece "Desfazer". */
  handleSettleDebt: (debt: DebtRow, account: string, amount?: number) => Promise<void>;
  handleDeleteDebt: (id: number) => Promise<void>;
}

const DebtsContext = createContext<DebtsContextValue | null>(null);

/**
 * Quitar (ou pagar uma parte) move dinheiro: vira uma transação normal, a partir da data
 * do pagamento (não afeta meses já fechados). Fica fora do provider para o
 * React Compiler conseguir otimizá-lo (ele não aceita condicionais dentro de try).
 */
function buildSettlementTransaction(debt: DebtRow, amount: number, date: string, account: string) {
  const isLent = debt.type === "lent";
  const type: TransactionType = isLent ? "income" : "expense";
  return {
    amount,
    date,
    description: isLent
      ? `Recebimento de ${debt.person}`
      : `Pagamento a ${debt.person}`,
    type,
    category: DEBT_CATEGORY,
    account,
  };
}

export function DebtsProvider({ children }: { children: ReactNode }) {
  const { currentDay, currentMonthNum, currentYearStr } = useToday();
  const { saveTransaction, refreshTransactions } = useTransactionsMutations();
  const { showAlert, showToast } = useAlert();

  const {
    pendingDebts,
    settledDebts,
    totalToReceive,
    totalToPay,
    isLoadingDebts,
    addDebt,
    editDebt,
    payDebt,
    undoPayment,
    removeDebt,
  } = useDebts();
  const [isDebtModalOpen, setIsDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtRow | null>(null);
  const [pendingSettleDebt, setPendingSettleDebt] = useState<{ debt: DebtRow; account: string } | null>(null);

  const handleAddDebt = async (data: DebtInput) => {
    try {
      await addDebt(data);
      showToast("Dívida registrada");
    } catch (error) {
      logError("Erro ao registrar dívida/empréstimo:", error);
      showAlert("Erro", "Não foi possível registrar.");
    }
  };

  const handleEditDebt = async (id: number, data: DebtUpdate) => {
    try {
      await editDebt(id, data);
      showToast("Dívida atualizada");
    } catch (error) {
      logError("Erro ao editar dívida:", error);
      showAlert("Erro", "Não foi possível salvar as mudanças.");
    }
  };

  const requestSettleDebt = (debt: DebtRow, account: string) => setPendingSettleDebt({ debt, account });
  const cancelSettleDebt = () => setPendingSettleDebt(null);

  const undoSettle = async (id: number, amount: number, transactionId: number | null) => {
    try {
      await undoPayment(id, amount, transactionId);
      await refreshTransactions();
    } catch (error) {
      logError("Erro ao desfazer o pagamento:", error);
      showAlert("Erro", "Não foi possível desfazer o pagamento.");
    }
  };

  const handleSettleDebt = async (debt: DebtRow, account: string, amount: number = debtRemaining(debt)) => {
    const left = debtRemaining({ amount: debtRemaining(debt), paid_amount: amount });
    const done = left > 0 ? `Registrado no seu saldo. Faltam ${formatCurrency(left)}` : "Dívida quitada e registrada no seu saldo";
    try {
      const todayStr = `${currentDay}/${currentMonthNum}/${currentYearStr}`;
      await payDebt(debt.id, amount, todayStr);

      // Só a partir de agora o valor entra no saldo.
      const transactionId = await saveTransaction(null, buildSettlementTransaction(debt, amount, todayStr, account));

      showToast(done, () => void undoSettle(debt.id, amount, transactionId));
    } catch (error) {
      logError("Erro ao quitar dívida:", error);
      showAlert("Erro", "Não foi possível registrar o pagamento.");
    }
  };

  const handleDeleteDebt = async (id: number) => {
    try {
      await removeDebt(id);
      showToast("Dívida excluída");
    } catch (error) {
      logError("Erro ao excluir dívida:", error);
      showAlert("Erro", "Não foi possível excluir o registro.");
    }
  };

  const value: DebtsContextValue = {
    pendingDebts,
    settledDebts,
    totalToReceive,
    totalToPay,
    isLoadingDebts,
    isDebtModalOpen,
    setIsDebtModalOpen,
    handleAddDebt,
    editingDebt,
    setEditingDebt,
    handleEditDebt,
    pendingSettleDebt,
    requestSettleDebt,
    cancelSettleDebt,
    handleSettleDebt,
    handleDeleteDebt,
  };

  return (
    <DebtsContext.Provider value={value}>{children}</DebtsContext.Provider>
  );
}

export function useDebtsContext() {
  return useRequiredContext(DebtsContext, "useDebtsContext", "DebtsProvider");
}
