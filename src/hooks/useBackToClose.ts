import { useEffect } from "react";
import { BackHandler } from "react-native";

import { useStableCallback } from "./useStableCallback";

/** Enquanto `visible`, o botão voltar do Android fecha o formulário em vez de sair da tela. (O Modal nativo já faz isso por onRequestClose.) */
export function useBackToClose(visible: boolean, onClose: () => void): void {
  const close = useStableCallback(onClose);
  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [visible, close]);
}
