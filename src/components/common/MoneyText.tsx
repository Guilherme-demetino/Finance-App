import { StyleSheet, type StyleProp, type TextStyle } from "react-native";

import { Text } from "../../theme";
import { formatCurrency, splitCurrency } from "../../utils/currency";

interface MoneyTextProps {
  value: number;
  forceSign?: "+" | "-";
  /** Tamanho dos reais; "R$" e centavos saem com pouco mais da metade disso. */
  fontSize: number;
  style?: StyleProp<TextStyle>;
}

/** Quanto do tamanho dos reais o "R$" e os centavos ocupam. */
export const MONEY_MINOR_RATIO = 0.55;

/**
 * Saldo grande com "R$" e centavos menores que o valor (R$ **1.234**,56), como nos apps de banco:
 * o olho vai direto para os reais. O leitor de tela lê o valor inteiro, como texto normal.
 */
export function MoneyText({ value, forceSign, fontSize, style }: MoneyTextProps) {
  const { prefix, whole, cents } = splitCurrency(value, forceSign ? { forceSign } : undefined);
  // O Text do app troca o peso pela família da Inter em cada pedaço: o "R$" e os centavos
  // precisam repetir o peso do valor, senão saem finos.
  const { fontWeight } = StyleSheet.flatten(style) ?? {};
  const minor = { fontSize: Math.round(fontSize * MONEY_MINOR_RATIO), fontWeight };
  return (
    <Text
      style={[style, { fontSize }]}
      accessibilityLabel={formatCurrency(value, forceSign ? { forceSign } : undefined)}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.6}
    >
      <Text style={minor}>{prefix}</Text>
      {whole}
      <Text style={minor}>{cents}</Text>
    </Text>
  );
}
