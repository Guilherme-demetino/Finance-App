import type { ReactNode } from "react";
import { View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from "react-native";

import { makeStyles, Text, TextInput, useTheme } from "../../theme";

interface FormGroupProps {
  label: string;
  /** Explicação pequena embaixo do campo. */
  hint?: string | null;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/** Rótulo em cima, conteúdo embaixo: a base dos campos, usada direto quando o conteúdo não é um texto (fichas, chaves). */
export function FormGroup({ label, hint, style, children }: FormGroupProps) {
  const styles = useFieldStyles();
  return (
    <View style={[styles.group, style]}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

interface FormFieldProps extends Omit<TextInputProps, "style" | "onChangeText"> {
  label: string;
  hint?: string | null;
  onChangeText: (text: string) => void;
  /** Dia, mês ou número de parcelas: teclado numérico, até dois algarismos e nada além de números. */
  digits?: boolean;
  /** Estilo do bloco todo (rótulo + campo). */
  style?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

/** Campo de texto padrão dos formulários. O leitor de tela lê o rótulo, a não ser que venha outro texto. */
export function FormField({ label, hint, onChangeText, digits = false, style, inputStyle, ...input }: FormFieldProps) {
  const { colors } = useTheme();
  const styles = useFieldStyles();
  return (
    <FormGroup label={label} hint={hint} style={style}>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textPlaceholder}
        {...(digits ? { keyboardType: "number-pad" as const, maxLength: 2 } : null)}
        {...input}
        onChangeText={digits ? (text) => onChangeText(text.replace(/\D/g, "")) : onChangeText}
        style={[styles.input, inputStyle]}
      />
    </FormGroup>
  );
}

/** Mensagem de erro do formulário, logo acima do botão de salvar. Sem mensagem, não ocupa espaço. */
export function FormError({ message }: { message: string | null | undefined }) {
  const styles = useFieldStyles();
  if (!message) return null;
  return (
    <Text style={styles.error} accessibilityRole="alert">
      {message}
    </Text>
  );
}

export const useFieldStyles = makeStyles(({ colors }) => ({
  group: { marginBottom: 16 },
  label: { color: colors.textMuted, fontSize: 13, marginBottom: 8 },
  hint: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 6 },
  input: { backgroundColor: colors.surfaceAlt, color: colors.textPrimary, padding: 16, borderRadius: 16 },
  error: { color: colors.expense, fontSize: 13, lineHeight: 18, marginBottom: 12 },
}));
