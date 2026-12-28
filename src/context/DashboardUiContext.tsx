import { createContext, type ReactNode } from "react";
import { useSharedValue, type SharedValue } from "react-native-reanimated";

import { useRequiredContext } from "./useRequiredContext";

// Acompanha o quanto a tela rolou pra animar a borda do cabeçalho fixo.
// Compartilhado entre as abas pra o cabeçalho (renderizado uma vez no
// layout) reagir ao scroll de qualquer uma delas. É um valor compartilhado do
// Reanimated, com identidade fixa: rolar não re-renderiza ninguém.
const ScrollContext = createContext<SharedValue<number> | null>(null);

export function DashboardUiProvider({ children }: { children: ReactNode }) {
  const scrollY = useSharedValue(0);
  return <ScrollContext.Provider value={scrollY}>{children}</ScrollContext.Provider>;
}

export function useScrollY() {
  return useRequiredContext(
    ScrollContext,
    "useScrollY",
    "DashboardUiProvider",
  );
}
