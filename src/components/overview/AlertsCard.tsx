import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity, View } from "react-native";
import type { AppAlert } from "../../utils/budget/alerts";
import { Text, useTheme } from "../../theme";

interface AlertsCardProps {
  alerts: AppAlert[];
  /** Abre a aba em que o aviso se resolve. */
  onOpen: (screen: AppAlert["screen"]) => void;
}

const SCREEN_NAMES: Record<AppAlert["screen"], string> = { budget: "Orçamento", debts: "Dívidas", cards: "Cartões" };

/** Avisos do Início; tocar leva para a aba em que dá para resolver. */
export function AlertsCard({ alerts, onOpen }: AlertsCardProps) {
  const { colors } = useTheme();
  if (alerts.length === 0) return null;

  return (
    <View style={{ gap: 8, marginBottom: 16 }}>
      {alerts.map((alert) => {
        const isDanger = alert.level === "danger";
        const color = isDanger ? colors.expense : colors.categoryAmber;

        return (
          <TouchableOpacity
            key={alert.id}
            onPress={() => onOpen(alert.screen)}
            accessibilityRole="button"
            accessibilityLabel={`${alert.message} Abrir ${SCREEN_NAMES[alert.screen]}`}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              backgroundColor: `${color}1A`,
              borderWidth: 1,
              borderColor: color,
              borderRadius: 16,
              paddingVertical: 12,
              paddingHorizontal: 14,
            }}
          >
            <Ionicons
              name={isDanger ? "alert-circle" : "warning"}
              size={20}
              color={color}
            />
            <Text style={{ flex: 1, color: colors.textPrimary, fontSize: 13, lineHeight: 18 }}>
              {alert.message}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
