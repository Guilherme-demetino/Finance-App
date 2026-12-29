import { useBudgetActions } from "../../context/BudgetContext";
import { useTransactionForm } from "../../context/TransactionFormContext";
import { formatCurrencyInput } from "../../utils/currency";
import { TransactionModal } from "../transactions/TransactionModal";

/** Formulário completo (editar, recibo e "Mais opções"), ligado ao contexto do formulário. */
export function TransactionModalContainer() {
  const {
    isTransactionModalOpen,
    isQuickForm,
    setIsTransactionModalOpen,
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
    setTransactionPaid,
    isRecurring,
    setIsRecurring,
    recurringMonths,
    setRecurringMonths,
    installmentCount,
    setInstallmentCount,
    editingTransactionId,
    isEditingSeries,
    scanOnOpen,
    clearScanOnOpen,
    applyToFollowing,
    setApplyToFollowing,
    handleSaveTransaction,
  } = useTransactionForm();
  const { handleDeleteCategory } = useBudgetActions();

  // Montado só enquanto está aberto: assim relê as contas, que podem ter sido criadas no lançamento rápido.
  if (!isTransactionModalOpen || isQuickForm) return null;

  return (
    <TransactionModal
      visible
      onClose={() => {
        setEditingTransactionId(null);
        setIsTransactionModalOpen(false);
      }}
      transactionType={transactionType}
      setTransactionType={setTransactionType}
      transactionTitle={transactionTitle}
      setTransactionTitle={setTransactionTitle}
      transactionAmount={transactionAmount}
      setTransactionAmount={setTransactionAmount}
      transactionDate={transactionDate}
      setTransactionDate={setTransactionDate}
      transactionCategory={transactionCategory}
      setTransactionCategory={setTransactionCategory}
      transactionAccount={transactionAccount}
      setTransactionAccount={setTransactionAccount}
      transactionPaid={transactionPaid}
      setTransactionPaid={setTransactionPaid}
      isRecurring={isRecurring}
      setIsRecurring={setIsRecurring}
      recurringMonths={recurringMonths}
      setRecurringMonths={setRecurringMonths}
      installmentCount={installmentCount}
      setInstallmentCount={setInstallmentCount}
      isEditing={!!editingTransactionId}
      series={editingTransactionId && isEditingSeries ? { applyToFollowing, setApplyToFollowing } : null}
      scanOnOpen={scanOnOpen}
      onScanStarted={clearScanOnOpen}
      formatCurrency={formatCurrencyInput}
      onSave={handleSaveTransaction}
      onDeleteCategory={handleDeleteCategory}
    />
  );
}
