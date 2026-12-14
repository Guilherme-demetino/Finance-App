import { forwardRef } from "react";
import {
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
} from "react-native";

import { useTheme } from "./ThemeContext";
import { applyAppFont } from "./fonts";
import { scaleTextStyle } from "./textScale";

/**
 * Números com largura fixa (algarismos tabulares) em todo texto do app: valores em lista e
 * colunas ficam alinhados e um saldo que muda não "pula" de largura. Só afeta os algarismos;
 * um estilo que já escolhe `fontVariant` fica com o seu.
 */
const TABULAR_NUMBERS = { fontVariant: ["tabular-nums" as const] };

/**
 * Text e TextInput do app: iguais aos do React Native, mas aplicam a fonte do app
 * (Inter, quando carregada) e o tamanho de fonte escolhido em "Aparência e
 * acessibilidade". O tamanho do sistema (Configurações do Android) continua valendo por cima.
 */
export const Text = forwardRef<RNText, TextProps>(function Text({ style, ...props }, ref) {
  const { fontScale } = useTheme();
  return <RNText ref={ref} style={[TABULAR_NUMBERS, applyAppFont(scaleTextStyle(style, fontScale))]} {...props} />;
});

export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput(
  { style, ...props },
  ref,
) {
  const { fontScale } = useTheme();
  return <RNTextInput ref={ref} style={applyAppFont(scaleTextStyle(style, fontScale))} {...props} />;
});
