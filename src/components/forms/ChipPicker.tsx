import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, ScrollView, TouchableOpacity, View, type StyleProp, type ViewStyle } from "react-native";

import { Text, useTheme } from "../../theme";

export interface ChipOption {
  key: string;
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Bolinha e contorno na cor (contas); sem cor, contorno fino do tema (categorias). */
  color?: string;
  /** Lixeira dentro da ficha (só para o que o usuário criou). */
  onDelete?: () => void;
}

interface ChipPickerProps {
  label: string;
  options: ChipOption[];
  onCreate: () => void;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Linha de fichas que desliza para o lado (categorias, contas), com "+ Nova" no começo. */
export function ChipPicker({ label, options, onCreate, loading = false, style }: ChipPickerProps) {
  const { colors } = useTheme();
  const chip = {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    flexDirection: "row" as const,
    alignItems: "center" as const,
  };
  const chipText = { color: colors.textPrimary, fontSize: 12, fontWeight: "bold" as const };

  return (
    <View style={[{ marginBottom: 24 }, style]}>
      <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: 10 }}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          <TouchableOpacity onPress={onCreate} accessibilityRole="button" style={[chip, { gap: 4 }]}>
            <Ionicons name="add" size={14} color={colors.textPrimary} />
            <Text style={chipText}>Nova</Text>
          </TouchableOpacity>

          {loading && <ActivityIndicator size="small" color={colors.textMuted} />}

          {options.map((option) => (
            <TouchableOpacity
              key={option.key}
              onPress={option.onPress}
              accessibilityRole="button"
              accessibilityState={{ selected: option.selected }}
              style={[chip, { gap: 6, opacity: option.selected ? 1 : 0.5 }, option.color ? { borderColor: option.color } : null]}
            >
              {option.color ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: option.color }} /> : null}
              <Text style={chipText}>{option.label}</Text>
              {option.onDelete && (
                <TouchableOpacity onPress={option.onDelete} hitSlop={8}>
                  <Ionicons name="trash-outline" size={14} color={colors.expense} />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
