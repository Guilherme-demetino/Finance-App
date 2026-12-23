import { ScrollView, TouchableOpacity, View } from "react-native";

import { useTheme } from "../../theme";
import { FormGroup } from "./FormField";

interface ColorPickerProps<T extends string> {
  options: readonly T[];
  selected: T;
  onSelect: (color: T) => void;
}

/** Linha de bolinhas para escolher a cor de uma conta ou categoria. */
export function ColorPicker<T extends string>({ options, selected, onSelect }: ColorPickerProps<T>) {
  const { colors } = useTheme();
  return (
    <FormGroup label="Cor" style={{ marginBottom: 24 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          {options.map((color, index) => (
            <TouchableOpacity
              key={color}
              onPress={() => onSelect(color)}
              accessibilityRole="button"
              accessibilityState={{ selected: selected === color }}
              accessibilityLabel={`Cor ${index + 1} de ${options.length}`}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: color,
                borderWidth: 3,
                borderColor: selected === color ? colors.textPrimary : "transparent",
              }}
            />
          ))}
        </View>
      </ScrollView>
    </FormGroup>
  );
}
