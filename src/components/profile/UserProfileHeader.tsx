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
    paddingHorizontal: 14,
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
  greeting: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "500",
  },
}));

export function UserProfileHeader({
  userName,
  userImage,
  selectedMonth,
  selectedYear,
  selectedAccount,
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
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <Text style={selector.greeting} numberOfLines={1}>
            {userName ? `Olá, ${userName}` : "Olá"}
          </Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TouchableOpacity
              style={selector.button}
              onPress={onOpenMonthModal}
              accessibilityRole="button"
              accessibilityLabel={`Mês: ${selectedMonth}. Trocar mês`}
            >
              <Text style={selector.text} numberOfLines={1}>
                {selectedMonth}
              </Text>
              <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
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
              <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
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
