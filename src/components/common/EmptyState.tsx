import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { View } from "react-native";

import { ScalePressable } from "./ScalePressable";

import { Text, makeStyles, useTheme } from "../../theme";

interface EmptyStateProps {
  icon: ComponentProps<typeof Ionicons>["name"];
  title: string;
  message?: string;
  /** Botão de ação (ex.: "Nova transação"); sem ele, o estado vazio só explica. */
  actionLabel?: string;
  onAction?: () => void;
  /** Versão menor, para dentro de um cartão (ícone menor, menos espaço em volta). */
  compact?: boolean;
}

/**
 * Estado vazio padrão do app: ícone num círculo, título, frase e, quando faz sentido,
 * um botão em pílula que leva direto à ação ("Nova transação", "Limpar filtros"...).
 */
export function EmptyState({ icon, title, message, actionLabel, onAction, compact = false }: EmptyStateProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const circle = compact ? 48 : 72;

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      <View style={[styles.iconCircle, { width: circle, height: circle, borderRadius: circle / 2 }]}>
        <Ionicons name={icon} size={compact ? 22 : 32} color={colors.textFaint} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <ScalePressable style={styles.action} onPress={onAction} accessibilityRole="button">
          <Text style={styles.actionText}>{actionLabel}</Text>
        </ScalePressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  container: { alignItems: "center", paddingVertical: 40, paddingHorizontal: 24 },
  containerCompact: { paddingVertical: 16, paddingHorizontal: 8 },
  iconCircle: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: "bold", textAlign: "center", marginBottom: 4 },
  message: { color: colors.textMuted, fontSize: 13, textAlign: "center", lineHeight: 18 },
  // Ação em pílula na cor do texto, como o botão principal do resto do app.
  action: {
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { color: colors.background, fontSize: 15, fontWeight: "700" },
}));
