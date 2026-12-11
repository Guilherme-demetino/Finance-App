import { StyleSheet, type StyleProp, type TextStyle } from "react-native";

/**
 * Fonte do app: Inter (pacote @expo-google-fonts/inter, carregado em src/app/_layout.tsx).
 *
 * No Android, uma fonte carregada em tempo de execução não troca de peso pelo `fontWeight`:
 * cada peso é uma família própria. Por isso o Text do app troca o `fontWeight` do estilo
 * pela família do peso certo. Enquanto a fonte não estiver carregada (ou se falhar), o
 * estilo fica como veio e o app usa a fonte do sistema.
 */
export const APP_FONT_FAMILIES = {
  400: "Inter_400Regular",
  500: "Inter_500Medium",
  600: "Inter_600SemiBold",
  700: "Inter_700Bold",
  800: "Inter_800ExtraBold",
} as const;

let appFontEnabled = false;

/** Chamado pelo layout raiz quando a Inter termina de carregar. */
export function enableAppFont(loaded: boolean): void {
  if (loaded) appFontEnabled = true;
}

export function isAppFontEnabled(): boolean {
  return appFontEnabled;
}

/** Família da Inter para um `fontWeight` do React Native ("bold" = 700; abaixo de 400 vira 400; 900 vira 800). */
export function fontFamilyForWeight(weight: TextStyle["fontWeight"]): string {
  if (weight === "bold") return APP_FONT_FAMILIES[700];
  const numeric = typeof weight === "number" ? weight : Number(weight);
  if (!Number.isFinite(numeric) || numeric < 450) return APP_FONT_FAMILIES[400];
  if (numeric < 550) return APP_FONT_FAMILIES[500];
  if (numeric < 650) return APP_FONT_FAMILIES[600];
  if (numeric < 750) return APP_FONT_FAMILIES[700];
  return APP_FONT_FAMILIES[800];
}

/**
 * Aplica a Inter ao estilo: troca `fontWeight` pela família do peso. Um estilo que já
 * escolhe `fontFamily` (ex.: monoespaçada) fica como está.
 */
export function applyAppFont(
  style: StyleProp<TextStyle>,
  enabled: boolean = appFontEnabled,
): StyleProp<TextStyle> {
  if (!enabled) return style;
  const flat = StyleSheet.flatten(style) ?? {};
  if (flat.fontFamily) return style;
  const { fontWeight, ...rest } = flat;
  return { ...rest, fontFamily: fontFamilyForWeight(fontWeight) };
}
