import { useTransactionForm } from "../../context/TransactionFormContext";
import { TransactionForm } from "../transactions/TransactionForm";

/** O formulário de transação (lançar, editar e ler recibo), montado só enquanto está aberto. */
export function TransactionFormContainer() {
  const { isTransactionModalOpen, setIsTransactionModalOpen, setEditingTransactionId } = useTransactionForm();
  if (!isTransactionModalOpen) return null;
  return (
    <TransactionForm
      onClose={() => {
        setEditingTransactionId(null);
        setIsTransactionModalOpen(false);
      }}
    />
  );
}
