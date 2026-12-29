import { Ionicons } from "@expo/vector-icons";

import { makeStyles, Text, useTheme } from "../../theme";
import { ScalePressable } from "../common/ScalePressable";

interface PillProps {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  selected?: boolean;
  /** Contorno e texto na cor de destaque: a ficha guarda uma escolha fora do comum. */
  highlighted?: boolean;
  /** Presente = a ficha liga e desliga. */
  checked?: boolean;
  accessibilityLabel?: string;
}

/** Ficha arredondada do lançamento rápido: escolhe uma opção, abre uma escolha ou liga e desliga. */
export function Pill({ label, onPress, icon, iconColor, selected = false, highlighted = false, checked, accessibilityLabel }: PillProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <ScalePressable
      style={[styles.pill, highlighted && styles.pillHighlighted, selected && styles.pillSelected]}
      onPress={onPress}
      hitSlop={4}
      accessibilityRole={checked === undefined ? "button" : "checkbox"}
      accessibilityState={checked === undefined ? { selected } : { checked }}
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {icon ? <Ionicons name={icon} size={15} color={iconColor ?? (highlighted ? colors.accent : colors.textMuted)} /> : null}
      <Text style={[styles.pillText, highlighted && styles.pillTextHighlighted, selected && styles.pillTextSelected]} numberOfLines={1}>
        {label}
      </Text>
    </ScalePressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 38,
    maxWidth: "100%",
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillSelected: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  pillHighlighted: { backgroundColor: `${colors.accent}26`, borderColor: colors.accent },
  pillText: { color: colors.textPrimary, fontSize: 13, fontWeight: "600", flexShrink: 1 },
  pillTextHighlighted: { color: colors.accent },
  pillTextSelected: { color: colors.background },
}));
