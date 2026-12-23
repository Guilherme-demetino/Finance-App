import { TouchableOpacity, View } from "react-native";

import { Text, useTheme } from "../../theme";

interface ChoiceTabsProps<T extends string> {
  options: { key: T; label: string; color: string }[];
  value: T;
  onSelect: (key: T) => void;
}

/** Dois (ou mais) botões lado a lado, cada um com a sua cor: Receita/Despesa, Emprestei/Peguei, Guardar/Retirar. */
export function ChoiceTabs<T extends string>({ options, value, onSelect }: ChoiceTabsProps<T>) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 12, marginBottom: 20 }}>
      {options.map(({ key, label, color }) => {
        const active = value === key;
        return (
          <TouchableOpacity
            key={key}
            onPress={() => onSelect(key)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={{
              flex: 1,
              padding: 12,
              borderRadius: 16,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: active ? `${color}26` : colors.surfaceAlt,
              borderWidth: 1,
              borderColor: active ? color : colors.surfaceAlt,
            }}
          >
            <Text style={{ color: active ? color : colors.textMuted, fontWeight: "bold", textAlign: "center" }}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/** Receita / Despesa. */
export function TypeTabs({ value, onSelect }: { value: "income" | "expense"; onSelect: (type: "income" | "expense") => void }) {
  const { colors } = useTheme();
  return (
    <ChoiceTabs
      value={value}
      onSelect={onSelect}
      options={[
        { key: "income", label: "Receita", color: colors.income },
        { key: "expense", label: "Despesa", color: colors.expense },
      ]}
    />
  );
}
