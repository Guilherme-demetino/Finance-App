import { StyleSheet, View } from "react-native";

import { useAlertState } from "../../context/AlertContext";
import { useTransactionsData } from "../../context/TransactionsContext";
import { useFabLayout } from "../../hooks/useFabLayout";
import { Snackbar } from "../common/Snackbar";

// "+" (56 px, a 24 px da borda) mais uma folga de 12 px.
const FAB_SPACE = 92;

/** Avisos rápidos do painel, logo acima da barra de abas e ao lado do "+", empilhados: um aviso novo não tira o "Desfazer" da tela. */
export function SnackbarContainer() {
  const { pendingUndo, undoDelete, dismissUndo } = useTransactionsData();
  const { toast, dismissToast } = useAlertState();
  const fab = useFabLayout();

  if (!pendingUndo && !toast) return null;

  return (
    <View style={[styles.container, { bottom: fab.bottom, right: fab.isVisible ? FAB_SPACE : 16 }]} pointerEvents="box-none">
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
  container: { position: "absolute", left: 16, gap: 8 },
});
