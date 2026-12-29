import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity, View } from "react-native";

import { makeStyles, Text, useTheme } from "../../theme";
import { pressAmountKey, type AmountKey } from "../../utils/currency";

const ROWS: AmountKey[][] = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["00", "0", "back"],
];

interface AmountKeypadProps {
  /** Valor como o app o mostra no campo ("87,30"); vazio = nada digitado. */
  value: string;
  onChange: (value: string) => void;
  /** O valor já veio pronto (edição, recibo): o primeiro algarismo começa um novo, em vez de emendar nele. */
  startsOver?: boolean;
}

/** Teclado de dinheiro: cada tecla entra pelos centavos. Segurar o apagar limpa o valor todo. */
export function AmountKeypad({ value, onChange, startsOver = false }: AmountKeypadProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.pad}>
      {ROWS.map((row) => (
        <View key={row[0]} style={styles.row}>
          {row.map((key) => (
            <TouchableOpacity
              key={key}
              style={styles.key}
              onPress={() => onChange(pressAmountKey(startsOver && key !== "back" ? "" : value, key))}
              onLongPress={key === "back" ? () => onChange("") : undefined}
              accessibilityRole="button"
              accessibilityLabel={key === "back" ? "Apagar" : key}
            >
              {key === "back" ? (
                <Ionicons name="backspace-outline" size={22} color={colors.textPrimary} />
              ) : (
                <Text style={styles.keyText}>{key}</Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  pad: { gap: 6 },
  row: { flexDirection: "row", gap: 6 },
  key: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
  },
  keyText: { color: colors.textPrimary, fontSize: 20, fontWeight: "600" },
}));
