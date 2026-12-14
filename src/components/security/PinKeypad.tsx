import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity, View } from "react-native";

import { Text, makeStyles, useTheme } from "../../theme";

/** Quantos dígitos tem o PIN do app. */
export const PIN_LENGTH = 4;

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "bio", "0", "back"] as const;

/** As bolinhas que mostram quantos dígitos já foram digitados. */
export function PinDots({ filled }: { filled: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.dots}>
      {Array.from({ length: PIN_LENGTH }, (_, index) => (
        <View
          key={index}
          style={[
            styles.dot,
            index < filled
              ? { backgroundColor: colors.accent, borderColor: colors.accent }
              : { backgroundColor: "transparent" },
          ]}
        />
      ))}
    </View>
  );
}

interface PinKeypadProps {
  onPressNumber: (digit: string) => void;
  onDelete: () => void;
  /** Botão de digital no canto esquerdo de baixo; sem ele, o canto fica vazio. */
  onBiometric?: () => void;
  /** Bloqueado por tentativas erradas: o teclado fica apagado. */
  locked?: boolean;
}

/**
 * Teclado numérico redondo da tela de PIN (1–9, digital, 0, apagar). Só desenha e avisa as
 * teclas: quem decide o que fazer com cada dígito é a tela.
 */
export function PinKeypad({ onPressNumber, onDelete, onBiometric, locked = false }: PinKeypadProps) {
  const { colors } = useTheme();
  const styles = useStyles();

  return (
    <View style={[styles.keypad, locked && styles.keypadLocked]}>
      {KEYS.map((item, index) => {
        if (item === "bio") {
          if (onBiometric) {
            return (
              <TouchableOpacity
                key={index}
                style={styles.keyEmpty}
                onPress={onBiometric}
                accessibilityRole="button"
                accessibilityLabel="Desbloquear com a digital"
              >
                <Ionicons name="finger-print-outline" size={36} color={colors.income} />
              </TouchableOpacity>
            );
          }
          return <View key={index} style={styles.keyEmpty} />;
        }

        if (item === "back") {
          return (
            <TouchableOpacity
              key={index}
              style={styles.key}
              onPress={onDelete}
              accessibilityRole="button"
              accessibilityLabel="Apagar"
            >
              <Ionicons name="backspace-outline" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          );
        }

        return (
          <TouchableOpacity key={index} style={styles.key} onPress={() => onPressNumber(item)} accessibilityRole="button">
            <Text style={styles.keyText}>{item}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ colors, highContrast }) => ({
  dots: {
    flexDirection: "row",
    gap: 18,
    marginBottom: 48,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.borderSubtle,
  },
  keypad: {
    width: "100%",
    maxWidth: 300,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 24,
    rowGap: 16,
  },
  keypadLocked: {
    opacity: 0.35,
  },
  key: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.surface,
    borderWidth: highContrast ? 1 : 0,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  keyEmpty: {
    width: 76,
    height: 76,
    justifyContent: "center",
    alignItems: "center",
  },
  keyText: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: "500",
  },
}));
