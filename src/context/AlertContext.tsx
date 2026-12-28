import {
  createContext,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useRequiredContext } from "./useRequiredContext";

interface AlertActions {
  /** Janela com OK: erros e o que a pessoa precisa ler. */
  showAlert: (title: string, message: string) => void;
  /** Aviso rápido que some sozinho: confirma o que deu certo sem pedir um toque. Com `onUndo`, oferece "Desfazer". */
  showToast: (message: string, onUndo?: () => void) => void;
}

interface AlertState {
  alertVisible: boolean;
  alertTitle: string;
  alertMessage: string;
  setAlertVisible: (value: boolean) => void;
  /** `id` muda a cada aviso, para a contagem recomeçar mesmo com o texto igual. */
  toast: { id: number; message: string; onUndo?: () => void } | null;
  dismissToast: () => void;
}

// Dois contextos: quem só dispara avisos (quase todo mundo) recebe um valor
// que nunca muda; só o componente que desenha o aviso acompanha o estado.
const AlertActionsContext = createContext<AlertActions | null>(null);
const AlertStateContext = createContext<AlertState | null>(null);

export function AlertProvider({ children }: { children: ReactNode }) {
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");

  const showAlert = useCallback((title: string, message: string) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVisible(true);
  }, []);

  const [toast, setToast] = useState<AlertState["toast"]>(null);
  const showToast = useCallback(
    (message: string, onUndo?: () => void) =>
      setToast((current) => ({ id: (current?.id ?? 0) + 1, message, onUndo })),
    [],
  );
  const dismissToast = useCallback(() => setToast(null), []);

  const actions = useMemo(() => ({ showAlert, showToast }), [showAlert, showToast]);
  const state: AlertState = {
    alertVisible,
    alertTitle,
    alertMessage,
    setAlertVisible,
    toast,
    dismissToast,
  };

  return (
    <AlertActionsContext.Provider value={actions}>
      <AlertStateContext.Provider value={state}>
        {children}
      </AlertStateContext.Provider>
    </AlertActionsContext.Provider>
  );
}

export function useAlert() {
  return useRequiredContext(AlertActionsContext, "useAlert", "AlertProvider");
}

export function useAlertState() {
  return useRequiredContext(
    AlertStateContext,
    "useAlertState",
    "AlertProvider",
  );
}
