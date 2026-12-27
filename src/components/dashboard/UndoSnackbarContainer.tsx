import { useTransactionsData } from "../../context/TransactionsContext";
import { UndoSnackbar } from "../common/UndoSnackbar";

export function UndoSnackbarContainer() {
  const { pendingUndo, undoDelete, dismissUndo } = useTransactionsData();

  if (!pendingUndo) return null;

  return (
    <UndoSnackbar
      // Exclusão nova, contagem nova, mesmo que a mensagem seja igual.
      key={pendingUndo.ids[0]}
      message={pendingUndo.message}
      onUndo={undoDelete}
      onDismiss={dismissUndo}
    />
  );
}
