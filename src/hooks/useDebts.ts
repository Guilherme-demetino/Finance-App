import { useEffect, useState } from "react";
import {
  createDebt,
  deleteDebt,
  getAllDebts,
  registerDebtPayment,
  undoDebtPayment,
  updateDebt,
  type DebtInput,
  type DebtUpdate,
} from "../database/debts";
import type { DebtRow } from "../types";
import { sumRemaining } from "../utils/debts";
import { logError } from "../utils/logger";

/**
 * Dívidas/empréstimos entre você e outras pessoas — ficam fora do fluxo
 * normal de receita/despesa enquanto pendentes. Só entram no cálculo do
 * saldo quando pagas, inteiras ou em partes (ver handleSettleDebt no DebtsContext, que
 * cria a transação correspondente nesse momento).
 */
export function useDebts() {
  const [debts, setDebts] = useState<DebtRow[]>([]);
  const [isLoadingDebts, setIsLoadingDebts] = useState(true);

  const refreshDebts = async () => {
    setIsLoadingDebts(true);
    try {
      const rows = await getAllDebts();
      setDebts(rows);
    } catch (error) {
      logError("Erro ao buscar dívidas:", error);
    } finally {
      setIsLoadingDebts(false);
    }
  };

  useEffect(() => {
    // isLoadingDebts já começa true, então aqui só busca (sem setState síncrono).
    let cancelled = false;
    getAllDebts()
      .then((rows) => {
        if (!cancelled) setDebts(rows);
      })
      .catch((error) => logError("Erro ao buscar dívidas:", error))
      .finally(() => {
        if (!cancelled) setIsLoadingDebts(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const addDebt = async (data: DebtInput) => {
    await createDebt(data);
    await refreshDebts();
  };

  const editDebt = async (id: number, data: DebtUpdate) => {
    await updateDebt(id, data);
    await refreshDebts();
  };

  const payDebt = async (id: number, amount: number, date: string) => {
    await registerDebtPayment(id, amount, date);
    await refreshDebts();
  };

  const undoPayment = async (id: number, amount: number, transactionId: number | null) => {
    await undoDebtPayment(id, amount, transactionId);
    await refreshDebts();
  };

  const removeDebt = async (id: number) => {
    await deleteDebt(id);
    await refreshDebts();
  };

  const pendingDebts = debts.filter((d) => d.status === "pending");
  const settledDebts = debts.filter((d) => d.status === "settled");

  const totalToReceive = sumRemaining(pendingDebts.filter((d) => d.type === "lent"));

  const totalToPay = sumRemaining(pendingDebts.filter((d) => d.type === "borrowed"));

  return {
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
  };
}
