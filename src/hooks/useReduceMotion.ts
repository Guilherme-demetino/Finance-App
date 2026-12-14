import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * "Remover animações" do Android (Acessibilidade). Quando ligado, os efeitos de toque e as
 * entradas animadas do app ficam parados. Começa como desligado e atualiza se o usuário mudar.
 */
export function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((value) => {
        if (active) setReduceMotion(value);
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener?.("reduceMotionChanged", setReduceMotion);
    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  return reduceMotion;
}
