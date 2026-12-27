import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, TouchableOpacity, View } from "react-native";
import { Text, modalCard, modalScrim, useTheme } from "../../theme";

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];
const COLUMN_WIDTH = `${100 / 7}%` as const;
const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const buildMonthGrid = (viewDate: Date): (Date | null)[] => {
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (Date | null)[] = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, month, day));
  }
  return cells;
};

interface CalendarPickerProps {
  visible: boolean;
  value: Date;
  onClose: () => void;
  onSelect: (date: Date) => void;
  accentColor?: string;
}

export function CalendarPicker({
  visible,
  value,
  onClose,
  onSelect,
  accentColor,
}: CalendarPickerProps) {
  const theme = useTheme();
  const { colors } = theme;
  const accent = accentColor ?? colors.income;
  const [viewDate, setViewDate] = useState(
    new Date(value.getFullYear(), value.getMonth(), 1),
  );

  const today = new Date();
  const cells = buildMonthGrid(viewDate);

  const goToPreviousMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
  };

  const arrowStyle = { backgroundColor: colors.surfaceAlt, borderRadius: 8, padding: 8 };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: modalScrim(theme, 0.6),
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <View
          style={{
            ...modalCard(theme),
            borderRadius: 24,
            padding: 20,
            width: "88%",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}>
            <TouchableOpacity
              onPress={goToPreviousMonth}
              style={arrowStyle}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Mês anterior"
            >
              <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text
              style={{ flex: 1, textAlign: "center", color: colors.textPrimary, fontSize: 16, fontWeight: "bold" }}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {`${MONTHS[viewDate.getMonth()]} ${viewDate.getFullYear()}`}
            </Text>
            <TouchableOpacity
              onPress={goToNextMonth}
              style={arrowStyle}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Próximo mês"
            >
              <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onClose}
              style={{ padding: 6 }}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Fechar calendário"
            >
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Linha própria, com a mesma largura de coluna dos dias: cada letra fica em cima do seu dia. */}
          <View style={{ flexDirection: "row", marginBottom: 4 }}>
            {WEEKDAYS.map((label, index) => (
              <View key={index} style={{ width: COLUMN_WIDTH, alignItems: "center" }}>
                <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "bold" }}>{label}</Text>
              </View>
            ))}
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {cells.map((date, index) => {
              if (!date) {
                return (
                  <View
                    key={index}
                    style={{ width: COLUMN_WIDTH, aspectRatio: 1 }}
                  />
                );
              }

              const isSelected = isSameDay(date, value);
              const isToday = isSameDay(date, today);

              return (
                <View
                  key={index}
                  style={{
                    width: COLUMN_WIDTH,
                    aspectRatio: 1,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <TouchableOpacity
                    onPress={() => onSelect(date)}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 17,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: isSelected
                        ? accent
                        : "transparent",
                      borderWidth: !isSelected && isToday ? 1 : 0,
                      borderColor: accent,
                    }}
                  >
                    <Text
                      style={{
                        color: isSelected ? colors.surface : colors.textPrimary,
                        fontWeight: isSelected || isToday ? "bold" : "normal",
                        fontSize: 13,
                      }}
                    >
                      {date.getDate()}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}
