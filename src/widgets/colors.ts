import type { ComponentProps } from "react";
import type { TextWidget } from "react-native-android-widget";

import { DARK_COLORS } from "../theme/palettes";

/** O tipo de cor que a biblioteca de widgets aceita (hex com "#"): as paletas são `string` comum. */
type WidgetColor = NonNullable<NonNullable<ComponentProps<typeof TextWidget>["style"]>["color"]>;
const widgetColor = (hex: string) => hex as WidgetColor;

/**
 * Cores dos widgets de tela inicial: a paleta escura padrão do app. Os widgets rodam fora da árvore
 * React (tarefa headless do Android) e não têm acesso ao ThemeContext, então não dá para usar
 * useTheme(); `theme/palettes.ts` é um arquivo puro (só constantes), então pode ser importado aqui
 * e as cores não ficam copiadas em dois lugares.
 */
export const WIDGET_COLORS = {
  surface: widgetColor(DARK_COLORS.surface),
  border: widgetColor(DARK_COLORS.border),
  textPrimary: widgetColor(DARK_COLORS.textPrimary),
  textMuted: widgetColor(DARK_COLORS.textSecondary),
  income: widgetColor(DARK_COLORS.income),
  expense: widgetColor(DARK_COLORS.expense),
} as const;
