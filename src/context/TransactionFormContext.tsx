import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { DEFAULT_ACCOUNT_NAME } from "../database/accounts";
import type {
  DisplayTransaction,
  TransactionRepeatMode,
  TransactionType,
} from "../types";
import { resolveFormAccount, saveLastFormAccount } from "../services/lastSelectionStorage";
import { formatCurrencyInput } from "../utils/currency";
import { getMonthNumber, isUntilToday, parseDateString } from "../utils/dates";
import { useAccountFilter } from "./AccountFilterContext";
import { useAlert } from "./AlertContext";
import { usePeriod, useToday } from "./PeriodContext";
import { useTransactionsMutations } from "./TransactionsContext";
import { logError } from "../utils/logger";

/**
 * Campos do formulário de transação. Mudam a cada tecla digitada, por isso
 * ficam num contexto próprio: assim digitar não re-renderiza as telas.
 */
interface TransactionFormContextValue {
  isTransactionModalOpen: boolean;
  setIsTransactionModalOpen: (value: boolean) => void;
  /** Lançamento novo no formulário rápido; editar, Recibo e "Mais opções" usam o completo. */
  isQuickForm: boolean;
  /** "Mais opções": troca para o completo com tudo o que já foi digitado. */
  openFullForm: () => void;
  editingTransactionId: string | null;
  setEditingTransactionId: (value: string | null) => void;
  transactionType: TransactionType;
  setTransactionType: (value: TransactionType) => void;
  transactionTitle: string;
  setTransactionTitle: (value: string) => void;
  transactionAmount: string;
  setTransactionAmount: (value: string) => void;
  transactionDate: string;
  setTransactionDate: (value: string) => void;
  transactionCategory: string;
  setTransactionCategory: (value: string) => void;
  transactionAccount: string;
  setTransactionAccount: (value: string) => void;
  /** Já paga/recebida. Acompanha a data (até hoje = sim) até a pessoa mexer na chave. */
  transactionPaid: boolean;
  setTransactionPaid: (value: boolean) => void;
  isRecurring: boolean;
  setIsRecurring: (value: boolean) => void;
  recurringMonths: number;
  setRecurringMonths: (value: number) => void;
  installmentCount: number;
  setInstallmentCount: (value: number) => void;
  /** A transação em edição faz parte de uma série (recorrente ou parcelada). */
  isEditingSeries: boolean;
  /** Aberto pelo atalho "Recibo": o formulário chama a câmera e avisa que já chamou. */
  scanOnOpen: boolean;
  clearScanOnOpen: () => void;
  /** Na edição de uma série: vale para esta e as próximas, em vez de só esta. */
  applyToFollowing: boolean;
  setApplyToFollowing: (value: boolean) => void;
  handleSaveTransaction: () => Promise<void>;
}

/** Ações que abrem o formulário. Estáveis enquanto se digita, então quem só abre o modal (ex: histórico) não re-renderiza. */
interface TransactionActionsContextValue {
  handleOpenEditTransaction: (item: DisplayTransaction) => void;
  openNewTransactionModal: () => void;
  /** Atalhos do Início: o formulário já no tipo certo ou, em "receipt", abrindo a câmera para ler o recibo. */
  openFromShortcut: (shortcut: TransactionType | "receipt") => void;
}

const TransactionFormContext =
  createContext<TransactionFormContextValue | null>(null);
const TransactionActionsContext =
  createContext<TransactionActionsContextValue | null>(null);

export function TransactionFormProvider({ children }: { children: ReactNode }) {
  const { selectedMonth, selectedYear } = usePeriod();
  const { currentMonthNum, currentYearStr, currentDay } = useToday();
  const { saveTransaction } = useTransactionsMutations();
  const { showAlert, showToast } = useAlert();
  const { selectedAccount } = useAccountFilter();
  // Última conta usada num lançamento novo; o banco confere, ao abrir, se ela ainda existe.
  const lastAccount = useRef(DEFAULT_ACCOUNT_NAME);
  // Dois toques seguidos em Salvar não podem lançar duas vezes.
  const isSaving = useRef(false);

  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [isQuickForm, setIsQuickForm] = useState(false);
  const [editingTransactionId, setEditingTransactionId] = useState<
    string | null
  >(null);
  const [transactionType, setTransactionType] =
    useState<TransactionType>("expense");
  const [transactionTitle, setTransactionTitle] = useState("");
  const [transactionAmount, setTransactionAmount] = useState("");
  const [transactionDate, setTransactionDate] = useState(
    `${currentDay}/${currentMonthNum}/${currentYearStr}`,
  );
  const [transactionCategory, setTransactionCategory] = useState("Alimentação");
  const [transactionAccount, setTransactionAccount] = useState(DEFAULT_ACCOUNT_NAME);
  // null = a pessoa ainda não mexeu na chave: vale a data.
  const [paidChoice, setPaidChoice] = useState<boolean | null>(null);
  const transactionPaid =
    paidChoice ??
    isUntilToday(transactionDate, parseDateString(`${currentDay}/${currentMonthNum}/${currentYearStr}`));
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringMonths, setRecurringMonths] = useState(12);
  const [scanOnOpen, setScanOnOpen] = useState(false);
  const [installmentCount, setInstallmentCount] = useState(1);
  const [isEditingSeries, setIsEditingSeries] = useState(false);
  const [applyToFollowing, setApplyToFollowing] = useState(false);

  const handleOpenEditTransaction = useCallback((item: DisplayTransaction) => {
    setIsQuickForm(false);
    setEditingTransactionId(item.id);
    setTransactionType(item.type);
    setTransactionTitle(item.description);

    const rawCents = Math.round(item.amount * 100).toString();
    setTransactionAmount(formatCurrencyInput(rawCents));

    setTransactionDate(item.date);
    setTransactionCategory(
      item.category || (item.type === "income" ? "Salário" : "Alimentação"),
    );
    setTransactionAccount(item.account || DEFAULT_ACCOUNT_NAME);
    setPaidChoice(item.paid ?? null);
    // Editar nunca reabre como recorrente/parcelada. Se faz parte de uma série, começa em "só esta".
    setIsEditingSeries(!!item.recurrenceGroupId);
    setApplyToFollowing(false);
    setIsRecurring(false);
    setRecurringMonths(12);
    setInstallmentCount(1);
    setIsTransactionModalOpen(true);
  }, []);

  const handleSaveTransaction = async () => {
    if (isSaving.current) return;
    // Só o lançamento novo pode ficar sem título: ele aparece com o nome da categoria.
    if (editingTransactionId && !transactionTitle.trim()) {
      showAlert("Atenção", "Preencha o título da transação.");
      return;
    }
    if (!transactionAmount.trim()) {
      showAlert("Atenção", "Preencha o valor da transação.");
      return;
    }

    const cleanNumericValue = Number(
      String(transactionAmount).replace(/\./g, "").replace(",", "."),
    );

    if (isNaN(cleanNumericValue) || cleanNumericValue <= 0) {
      showAlert("Atenção", "Insira um valor válido.");
      return;
    }

    const safeDate =
      String(transactionDate).trim() ||
      `${currentDay}/${currentMonthNum}/${currentYearStr}`;
    const safeType: TransactionType =
      transactionType === "income" ? "income" : "expense";

    const rawCat = String(transactionCategory || "").trim();
    const safeCategory =
      rawCat !== "" ? rawCat : safeType === "income" ? "Salário" : "Outros";
    const safeTitle = transactionTitle.trim() || safeCategory;

    const isFollowing = !!editingTransactionId && isEditingSeries && applyToFollowing;
    const repeatMode: TransactionRepeatMode = isFollowing
      ? { kind: "following" }
      : isRecurring
      ? { kind: "recurring", months: recurringMonths }
      : installmentCount > 1
        ? { kind: "installment", count: installmentCount }
        : { kind: "single" };

    isSaving.current = true;
    try {
      await saveTransaction(
        editingTransactionId ? Number(editingTransactionId) : null,
        {
          amount: cleanNumericValue,
          date: safeDate,
          description: safeTitle,
          type: safeType,
          category: safeCategory,
          account: transactionAccount,
          paid: transactionPaid,
        },
        repeatMode,
      );

      const successMessage = isFollowing
        ? "Esta e as próximas foram atualizadas"
        : editingTransactionId
        ? "Transação atualizada"
        : repeatMode.kind === "recurring"
          ? `Transação salva para os próximos ${repeatMode.months} meses`
          : repeatMode.kind === "installment"
            ? `${safeType === "income" ? "Receita" : "Compra"} salva em ${repeatMode.count} parcelas`
            : "Transação salva";
      showToast(successMessage);
      if (!editingTransactionId) {
        lastAccount.current = transactionAccount;
        void saveLastFormAccount(transactionAccount);
      }

      setTransactionTitle("");
      setTransactionAmount("");
      setEditingTransactionId(null);
      setIsRecurring(false);
      setRecurringMonths(12);
      setInstallmentCount(1);
      setTransactionAccount(DEFAULT_ACCOUNT_NAME);
      setPaidChoice(null);
      setIsTransactionModalOpen(false);
    } catch (error) {
      logError("Erro ao salvar transação:", error);
      showAlert("Erro", "Não foi possível salvar a transação.");
    }
    isSaving.current = false;
  };

  const openNewTransactionModal = useCallback(() => {
    setIsQuickForm(true);
    setEditingTransactionId(null);
    setScanOnOpen(false);
    // O "+" abre em Receita (escolha do Guilherme), na mesma ordem dos atalhos do Início.
    setTransactionType("income");
    setTransactionTitle("");
    setTransactionAmount("");
    // Sem categoria de propósito: escolher é um dos três toques, e uma já marcada seria salva sem querer.
    setTransactionCategory("");
    const startAccount = selectedAccount ?? lastAccount.current;
    setTransactionAccount(startAccount);
    void resolveFormAccount(selectedAccount).then((account) => {
      if (selectedAccount === null) lastAccount.current = account;
      // Só corrige se a pessoa ainda não escolheu outra.
      setTransactionAccount((current) => (current === startAccount ? account : current));
    });
    setPaidChoice(null);
    setIsRecurring(false);
    setRecurringMonths(12);
    setInstallmentCount(1);

    const targetMonth = getMonthNumber(selectedMonth);
    let dayToUse = "01";
    if (targetMonth === currentMonthNum && selectedYear === currentYearStr) {
      dayToUse = currentDay;
    }

    setTransactionDate(`${dayToUse}/${targetMonth}/${selectedYear}`);
    setIsTransactionModalOpen(true);
  }, [
    selectedMonth,
    selectedYear,
    currentMonthNum,
    currentYearStr,
    currentDay,
    selectedAccount,
  ]);

  const openFromShortcut = useCallback(
    (shortcut: TransactionType | "receipt") => {
      openNewTransactionModal();
      setTransactionType(shortcut === "income" ? "income" : "expense");
      if (shortcut === "receipt") {
        setIsQuickForm(false);
        setTransactionCategory("Alimentação");
        setScanOnOpen(true);
      }
    },
    [openNewTransactionModal],
  );
  const clearScanOnOpen = useCallback(() => setScanOnOpen(false), []);
  const openFullForm = () => {
    if (!transactionCategory) setTransactionCategory(transactionType === "income" ? "Salário" : "Alimentação");
    setIsQuickForm(false);
  };

  const actions = useMemo(
    () => ({ handleOpenEditTransaction, openNewTransactionModal, openFromShortcut }),
    [handleOpenEditTransaction, openNewTransactionModal, openFromShortcut],
  );

  const form: TransactionFormContextValue = {
    isTransactionModalOpen,
    setIsTransactionModalOpen,
    isQuickForm,
    openFullForm,
    editingTransactionId,
    setEditingTransactionId,
    transactionType,
    setTransactionType,
    transactionTitle,
    setTransactionTitle,
    transactionAmount,
    setTransactionAmount,
    transactionDate,
    setTransactionDate,
    transactionCategory,
    setTransactionCategory,
    transactionAccount,
    setTransactionAccount,
    transactionPaid,
    setTransactionPaid: setPaidChoice,
    isRecurring,
    setIsRecurring,
    recurringMonths,
    setRecurringMonths,
    installmentCount,
    setInstallmentCount,
    isEditingSeries,
    scanOnOpen,
    clearScanOnOpen,
    applyToFollowing,
    setApplyToFollowing,
    handleSaveTransaction,
  };

  return (
    <TransactionActionsContext.Provider value={actions}>
      <TransactionFormContext.Provider value={form}>
        {children}
      </TransactionFormContext.Provider>
    </TransactionActionsContext.Provider>
  );
}

export function useTransactionForm() {
  const ctx = useContext(TransactionFormContext);
  if (!ctx) {
    throw new Error(
      "useTransactionForm deve ser usado dentro de um TransactionFormProvider",
    );
  }
  return ctx;
}

export function useTransactionActions() {
  const ctx = useContext(TransactionActionsContext);
  if (!ctx) {
    throw new Error(
      "useTransactionActions deve ser usado dentro de um TransactionFormProvider",
    );
  }
  return ctx;
}
