import { View } from "react-native";
import { formatCurrency } from "../../utils/currency";
import { Text, useTheme, type ThemeColors } from "../../theme";

interface BalanceCardProps {
  totalBalance: number;
}

/**
 * Cor do saldo: verde quando sobra, vermelho quando falta e neutra quando é zero
 * (o verde passaria a ideia de "positivo" num mês ainda sem lançamentos).
 * Menos de meio centavo conta como zero, para arredondamentos não pintarem o saldo.
 */
export function balanceColor(totalBalance: number, colors: ThemeColors): string {
  if (Math.abs(totalBalance) < 0.005) return colors.textSecondary;
  return totalBalance > 0 ? colors.income : colors.expense;
}

/** Saldo do mês mostrado no topo do Início. O mês e o ano já aparecem no cabeçalho, logo acima. */
export function BalanceCard({ totalBalance }: BalanceCardProps) {
  const { colors } = useTheme();

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 20,
        width: "100%",
        paddingVertical: 24,
        paddingHorizontal: 20,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: colors.surfaceAlt,
      }}
    >
      <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: 8 }}>Saldo do mês</Text>

      <Text
        style={{
          color: balanceColor(totalBalance, colors),
          fontSize: 32,
          fontWeight: "bold",
        }}
      >
        {formatCurrency(totalBalance)}
      </Text>
    </View>
  );
}
