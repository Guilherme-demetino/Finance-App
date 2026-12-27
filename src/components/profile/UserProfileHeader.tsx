import { Ionicons } from "@expo/vector-icons";
import { Image, TouchableOpacity, View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";
import { Text, makeStyles, useTheme } from "../../theme";

interface UserProfileHeaderProps {
  userName: string;
  userImage: string | null;
  selectedMonth: string;
  selectedYear: string;
  /** null = todas as contas juntas. Ausente/undefined esconde o seletor (só há uma conta). */
  selectedAccount?: string | null;
  /** Mês vizinho; ausente desliga a seta (fim dos anos do app). */
  onPreviousMonth?: () => void;
  onNextMonth?: () => void;
  /** Volta ao mês atual; ausente esconde o "Hoje" (já está nele). */
  onGoToToday?: () => void;
  onOpenMonthModal: () => void;
  onOpenYearModal: () => void;
  onOpenAccountModal?: () => void;
  onOpenMenu: () => void;
  /** Posição vertical do scroll da tela — usada pra suavizar a borda ao rolar. */
  scrollY?: SharedValue<number>;
}

// Distância de rolagem (em px) até a borda ficar totalmente visível.
const BORDER_FADE_DISTANCE = 24;
// Raio das bordas inferiores do cabeçalho — soft card em vez de corte reto.
const HEADER_RADIUS = 20;
const AVATAR_SIZE = 44;

// Seletores em pílula discreta (fundo um tom acima, sem contorno branco); no alto contraste ganham borda.
const useSelectorStyles = makeStyles(({ colors, highContrast }) => ({
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.surfaceAlt,
    borderWidth: highContrast ? 1 : 0,
    borderColor: colors.border,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  text: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    backgroundColor: colors.surfaceAlt,
    borderWidth: highContrast ? 1 : 0,
    borderColor: colors.border,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  chipText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: "600",
  },
  // Altura fixa: o "Hoje" aparece e some sem empurrar o resto do cabeçalho.
  greetingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 26 },
  today: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: `${colors.accent}1F`,
    borderWidth: highContrast ? 1 : 0,
    borderColor: colors.accent,
  },
  todayText: { color: colors.accent, fontSize: 12, fontWeight: "700" },
  periodRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  arrow: { width: 34, height: 36, alignItems: "center", justifyContent: "center" },
  greeting: {
    flexShrink: 1,
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "500",
  },
}));

function MonthArrow({ icon, label, onPress }: { icon: "chevron-back" | "chevron-forward"; label: string; onPress?: () => void }) {
  const { colors } = useTheme();
  const selector = useSelectorStyles();
  return (
    <TouchableOpacity
      style={[selector.arrow, !onPress && { opacity: 0.3 }]}
      onPress={onPress}
      disabled={!onPress}
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 2 }}
      accessibilityRole="button"
      accessibilityState={{ disabled: !onPress }}
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={20} color={colors.textPrimary} />
    </TouchableOpacity>
  );
}

export function UserProfileHeader({
  userName,
  userImage,
  selectedMonth,
  selectedYear,
  selectedAccount,
  onPreviousMonth,
  onNextMonth,
  onGoToToday,
  onOpenMonthModal,
  onOpenYearModal,
  onOpenAccountModal,
  onOpenMenu,
  scrollY,
}: UserProfileHeaderProps) {
  const { colors } = useTheme();
  const selector = useSelectorStyles();
  const animatedHeaderStyle = useAnimatedStyle(() => {
    const borderBottomColor = scrollY
      ? interpolateColor(
          scrollY.value,
          [0, BORDER_FADE_DISTANCE],
          ["transparent", colors.border],
        )
      : "transparent";
    return { borderBottomColor };
  });

  return (
    <Animated.View
      style={[
        {
          backgroundColor: colors.surface,
          width: "100%",
          zIndex: 999, // Garante que o cabeçalho fique acima de tudo e receba o toque
          elevation: 5, // Necessário para o Android priorizar a camada de toque
          borderBottomLeftRadius: HEADER_RADIUS,
          borderBottomRightRadius: HEADER_RADIUS,
          borderBottomWidth: 1,
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 14,
          gap: 10,
        },
        animatedHeaderStyle,
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <View style={selector.greetingRow}>
            <Text style={selector.greeting} numberOfLines={1}>
              {userName ? `Olá, ${userName}` : "Olá"}
            </Text>
            {onGoToToday && (
              <TouchableOpacity
                style={selector.today}
                onPress={onGoToToday}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Voltar para o mês atual"
              >
                <Ionicons name="today-outline" size={13} color={colors.accent} />
                <Text style={selector.todayText}>Hoje</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={selector.periodRow}>
            <MonthArrow icon="chevron-back" label="Mês anterior" onPress={onPreviousMonth} />
            <TouchableOpacity
              style={[selector.button, { flexShrink: 1 }]}
              onPress={onOpenMonthModal}
              accessibilityRole="button"
              accessibilityLabel={`Mês: ${selectedMonth}. Trocar mês`}
            >
              <Text style={selector.text} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {selectedMonth}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={selector.button}
              onPress={onOpenYearModal}
              accessibilityRole="button"
              accessibilityLabel={`Ano: ${selectedYear}. Trocar ano`}
            >
              <Text style={selector.text} numberOfLines={1}>
                {selectedYear}
              </Text>
            </TouchableOpacity>
            <MonthArrow icon="chevron-forward" label="Próximo mês" onPress={onNextMonth} />
          </View>
        </View>

        <TouchableOpacity
          onPress={onOpenMenu}
          accessibilityRole="button"
          accessibilityLabel="Abrir menu do perfil"
          hitSlop={8}
        >
          {userImage ? (
            <Image
              source={{ uri: userImage }}
              style={{
                width: AVATAR_SIZE,
                height: AVATAR_SIZE,
                borderRadius: AVATAR_SIZE / 2,
                borderWidth: 2,
                borderColor: colors.border,
              }}
            />
          ) : (
            <Ionicons name="person-circle-outline" size={AVATAR_SIZE} color={colors.accent} />
          )}
        </TouchableOpacity>
      </View>

      {onOpenAccountModal && (
        <TouchableOpacity
          style={selector.chip}
          onPress={onOpenAccountModal}
          accessibilityRole="button"
          accessibilityLabel={`Conta: ${selectedAccount ?? "Todas as contas"}. Alternar conta`}
        >
          <Ionicons name="wallet-outline" size={14} color={colors.textSecondary} />
          <Text style={selector.chipText} numberOfLines={1}>
            {selectedAccount ?? "Todas as contas"}
          </Text>
          <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
        </TouchableOpacity>
      )}
    </Animated.View>
  );
}
