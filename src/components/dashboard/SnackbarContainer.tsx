import { StyleSheet, View } from "react-native";

import { useAlertState } from "../../context/AlertContext";
import { useTransactionsData } from "../../context/TransactionsContext";
import { Snackbar } from "../common/Snackbar";

/** Avisos rápidos do painel, empilhados: um aviso novo não tira o "Desfazer" da tela. */
export function SnackbarContainer() {
  const { pendingUndo, undoDelete, dismissUndo } = useTransactionsData();
  const { toast, dismissToast } = useAlertState();

  if (!pendingUndo && !toast) return null;

  return (
    <View style={styles.container} pointerEvents="box-none">
      {toast ? (
        <Snackbar
          key={`aviso-${toast.id}`}
          message={toast.message}
          onUndo={
            toast.onUndo &&
            (() => {
              dismissToast();
              toast.onUndo?.();
            })
          }
          onDismiss={dismissToast}
        />
      ) : null}
      {pendingUndo ? (
        <Snackbar
          // Exclusão nova, contagem nova, mesmo que a mensagem seja igual.
          key={`desfazer-${pendingUndo.ids[0]}`}
          message={pendingUndo.message}
          onUndo={undoDelete}
          onDismiss={dismissUndo}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { position: "absolute", left: 16, right: 16, bottom: 216, gap: 8 },
});
