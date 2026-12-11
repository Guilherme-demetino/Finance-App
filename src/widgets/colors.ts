/**
 * Cores fixas (a paleta escura padrão do app — ver theme/palettes.ts). Os widgets de tela inicial rodam fora
 * da árvore React (tarefa headless do Android) e não têm acesso ao ThemeContext, então não dá para usar useTheme().
 */
export const WIDGET_COLORS = {
  surface: "#17191E",
  border: "#2A2E36",
  textPrimary: "#F2F3F5",
  textMuted: "#9BA1AB",
  income: "#2FD08A",
  expense: "#FF6B6B",
} as const;
