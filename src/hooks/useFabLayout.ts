import { usePathname } from "expo-router";

import { useTheme } from "../theme";

/** Onde fica o "+" do painel (o aviso rápido se encaixa ao lado dele). No Início ele dá lugar às ações rápidas. */
export function useFabLayout(): { isVisible: boolean; bottom: number } {
  const { fontScale } = useTheme();
  const pathname = usePathname();
  // Acompanha o crescimento da barra de abas (fontScale maior por acessibilidade) para não colar nela.
  return { isVisible: pathname !== "/dashboard", bottom: 100 + Math.round((fontScale - 1) * 20) };
}
