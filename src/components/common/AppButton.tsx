import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from "react-native";

import { ScalePressable } from "./ScalePressable";
import { Text, makeStyles, useTheme } from "../../theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

/**
 * - primary: a ação principal da tela (fundo de destaque).
 * - secondary: fundo um tom acima com contorno fino (o botão "comum" do app).
 * - outline: só o contorno, fundo transparente.
 * - danger: contorno com texto vermelho (apagar, desligar).
 * - ghost: só o texto, apagado (Cancelar, Fechar).
 */
export type AppButtonVariant = "primary" | "secondary" | "outline" | "danger" | "ghost";

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  icon?: IconName;
  disabled?: boolean;
  /** Mostra a rodinha no lugar do texto (a ação está em andamento) e não aceita toque. */
  loading?: boolean;
  /** "sm": mais baixo, para dentro de linhas e cartões. */
  size?: "md" | "sm";
  /** Cor do texto e do contorno, quando ela tem significado (ex.: verde para guardar, vermelho para retirar). */
  color?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Botão em pílula do app. Antes o mesmo estilo era escrito à mão em cada tela; agora uma
 * mudança de visual (cor, canto, altura) é feita aqui e vale para todos.
 */
export function AppButton({
  label,
  onPress,
  variant = "secondary",
  icon,
  disabled = false,
  loading = false,
  size = "md",
  color,
  accessibilityLabel,
  style,
}: AppButtonProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const variantColor =
    variant === "primary"
      ? colors.textOnColor
      : variant === "danger"
        ? colors.expense
        : variant === "ghost"
          ? colors.textMuted
          : colors.textPrimary;
  const textColor = color ?? variantColor;
  const inactive = disabled || loading;

  return (
    <ScalePressable
      style={[styles.base, size === "sm" && styles.small, styles[variant], color ? { borderColor: color } : null, inactive && styles.disabled, style]}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: inactive, busy: loading }}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={styles.content}>
          {icon ? <Ionicons name={icon} size={size === "sm" ? 16 : 18} color={textColor} /> : null}
          <Text style={[styles.label, size === "sm" && styles.labelSmall, { color: textColor }]}>{label}</Text>
        </View>
      )}
    </ScalePressable>
  );
}

interface IconButtonProps {
  icon: IconName;
  onPress: () => void;
  /** Obrigatório: o botão não tem texto, então o leitor de tela lê isto. */
  accessibilityLabel: string;
  /** Cor do ícone; padrão, a cor do texto. */
  color?: string;
  style?: StyleProp<ViewStyle>;
}

/** Botão redondo de 40 px só com ícone (voltar, fechar, adicionar), com fundo um tom acima e contorno fino. */
export function IconButton({ icon, onPress, accessibilityLabel, color, style }: IconButtonProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <ScalePressable
      style={[styles.round, style]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
    >
      <Ionicons name={icon} size={20} color={color ?? colors.textPrimary} />
    </ScalePressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  base: {
    minHeight: 48,
    borderRadius: 999,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  small: { minHeight: 40, paddingHorizontal: 14 },
  primary: { backgroundColor: colors.accent, borderColor: colors.accent },
  secondary: { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
  outline: { borderColor: colors.border },
  danger: { borderColor: colors.border },
  ghost: {},
  disabled: { opacity: 0.4 },
  content: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  label: { fontSize: 15, fontWeight: "700", textAlign: "center" },
  labelSmall: { fontSize: 13 },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
}));
