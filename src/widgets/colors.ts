import { DARK_COLORS } from "../theme/palettes";

/**
 * Cores dos widgets de tela inicial: a paleta escura padrão do app. Os widgets rodam fora da árvore
 * React (tarefa headless do Android) e não têm acesso ao ThemeContext, então não dá para usar
 * useTheme(); `theme/palettes.ts` é um arquivo puro (só constantes), então pode ser importado aqui
 * e as cores não ficam copiadas em dois lugares.
 */
export const WIDGET_COLORS = {
  surface: DARK_COLORS.surface,
  border: DARK_COLORS.border,
  textPrimary: DARK_COLORS.textPrimary,
  textMuted: DARK_COLORS.textSecondary,
  income: DARK_COLORS.income,
  expense: DARK_COLORS.expense,
} as const;
