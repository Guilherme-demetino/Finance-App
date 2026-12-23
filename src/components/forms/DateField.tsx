import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { TouchableOpacity, View, type StyleProp, type ViewStyle } from "react-native";

import { Text, useTheme } from "../../theme";
import { formatDateToString, parseDateString } from "../../utils/dates";
import { CalendarPicker } from "./CalendarPicker";
import { FormGroup, useFieldStyles } from "./FormField";

interface DateFieldProps {
  label: string;
  /** DD/MM/AAAA; vazio = sem data escolhida. */
  value: string;
  onChange: (date: string) => void;
  /** Cor de destaque do calendário; padrão, a cor de destaque do app. */
  accentColor?: string;
  /** Data opcional: mostra um "x" para tirar a data escolhida. */
  optional?: boolean;
  /** Nome curto para o leitor de tela ("Prazo"); padrão, o rótulo. */
  name?: string;
  style?: StyleProp<ViewStyle>;
}

/** Campo de data dos formulários: mostra a data e abre o calendário ao tocar. */
export function DateField({ label, value, onChange, accentColor, optional = false, name = label, style }: DateFieldProps) {
  const { colors } = useTheme();
  const styles = useFieldStyles();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <FormGroup label={label} style={style}>
      <TouchableOpacity
        onPress={() => setIsOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={value ? `${name}: ${value}` : `Escolher ${name.toLowerCase()}`}
        style={[styles.input, { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}
      >
        <Text style={{ color: value ? colors.textPrimary : colors.textPlaceholder }}>{value || "DD/MM/AAAA"}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          {optional && value ? (
            <TouchableOpacity
              onPress={() => onChange("")}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={`Remover ${name.toLowerCase()}`}
            >
              <Ionicons name="close-circle-outline" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
          <Ionicons name="calendar-outline" size={20} color={colors.textMuted} />
        </View>
      </TouchableOpacity>
      <CalendarPicker
        visible={isOpen}
        value={parseDateString(value)}
        accentColor={accentColor ?? colors.accent}
        onClose={() => setIsOpen(false)}
        onSelect={(date) => {
          setIsOpen(false);
          onChange(formatDateToString(date));
        }}
      />
    </FormGroup>
  );
}
