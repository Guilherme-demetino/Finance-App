import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { TouchableOpacity, View } from "react-native";

import { Text, makeStyles, useTheme } from "../../theme";

interface FilterSectionProps {
  title: string;
  /** O que está escolhido ("Todas", "Mercado, Lazer"): dá para conferir sem abrir. */
  summary: string;
  /** Tem algo escolhido: o resumo fica na cor de destaque. */
  isActive: boolean;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** Uma linha dos filtros do Histórico: título e resumo; tocar mostra ou esconde as opções. */
export function FilterSection({ title, summary, isActive, isOpen, onToggle, children }: FilterSectionProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.header}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        accessibilityLabel={`Filtro ${title}, ${summary}`}
      >
        <Text style={styles.title}>{title}</Text>
        <Text style={[styles.summary, isActive && styles.summaryActive]} numberOfLines={1}>
          {summary}
        </Text>
        <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
      </TouchableOpacity>
      {isOpen ? <View style={styles.content}>{children}</View> : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  container: { borderBottomWidth: 1, borderBottomColor: colors.border },
  header: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52 },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: "700" },
  summary: { flex: 1, color: colors.textMuted, fontSize: 13, textAlign: "right" },
  summaryActive: { color: colors.accent, fontWeight: "600" },
  content: { paddingBottom: 16 },
}));
