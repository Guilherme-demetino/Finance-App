import { useTransactionForm } from "../../context/TransactionFormContext";
import { QuickTransactionForm } from "../transactions/QuickTransactionForm";

/** O lançamento rápido, montado só enquanto está aberto. */
export function QuickTransactionContainer() {
  const { isTransactionModalOpen, isQuickForm, setIsTransactionModalOpen } = useTransactionForm();
  if (!isTransactionModalOpen || !isQuickForm) return null;
  return <QuickTransactionForm onClose={() => setIsTransactionModalOpen(false)} />;
}
