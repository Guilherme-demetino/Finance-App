import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { formatCurrency as formatCurrencyDisplay } from "../../utils/currency";
import { Text, useTheme } from "../../theme";
import { FormField } from "../forms/FormField";

const INSTALLMENT_OPTIONS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24];
const RECURRING_MONTHS_OPTIONS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24];
const MIN_INSTALLMENTS = 2;

interface InstallmentRecurrenceFieldsProps {
  isRecurring: boolean;
  setIsRecurring: (value: boolean) => void;
  recurringMonths: number;
  setRecurringMonths: (value: number) => void;
  installmentCount: number;
  setInstallmentCount: (value: number) => void;
  numericAmount: number;
  hasValidAmount: boolean;
}

/** Bloco "Repetição" do formulário de transação: alterna entre recorrente (todo mês) e parcelado (N vezes). */
export function InstallmentRecurrenceFields({
  isRecurring,
  setIsRecurring,
  recurringMonths,
  setRecurringMonths,
  installmentCount,
  setInstallmentCount,
  numericAmount,
  hasValidAmount,
}: InstallmentRecurrenceFieldsProps) {
  const { colors } = useTheme();
  // Texto do campo "Outro" (null = escolhendo pelas fichas).
  const [customCount, setCustomCount] = useState<string | null>(null);
  const typeCustomCount = (text: string) => {
    setCustomCount(text);
    // Vazio ou 1 não é parcelar: fica no mínimo até completar o número, e a linha de baixo mostra isso.
    setInstallmentCount(Math.max(MIN_INSTALLMENTS, Number(text)));
  };

  return (
    <View style={{ marginBottom: 24 }}>
      <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: 10 }}>
        Repetição
      </Text>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <TouchableOpacity
          onPress={() => {
            const next = !isRecurring;
            setIsRecurring(next);
            if (next) setInstallmentCount(1);
            setCustomCount(null);
          }}
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            backgroundColor: isRecurring ? `${colors.income}26` : colors.surfaceAlt,
            borderWidth: 1,
            borderColor: isRecurring ? colors.income : colors.surfaceAlt,
            borderRadius: 16,
            paddingVertical: 12,
          }}
        >
          <Ionicons
            name="repeat-outline"
            size={16}
            color={isRecurring ? colors.income : colors.textMuted}
          />
          <Text
            style={{
              color: isRecurring ? colors.income : colors.textMuted,
              fontWeight: "bold",
              fontSize: 13,
            }}
          >
            Recorrente
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setCustomCount(null);
            if (installmentCount > 1) {
              setInstallmentCount(1);
            } else {
              setInstallmentCount(2);
              setIsRecurring(false);
            }
          }}
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            backgroundColor:
              installmentCount > 1 ? `${colors.income}26` : colors.surfaceAlt,
            borderWidth: 1,
            borderColor:
              installmentCount > 1 ? colors.income : colors.surfaceAlt,
            borderRadius: 16,
            paddingVertical: 12,
          }}
        >
          <Ionicons
            name="card-outline"
            size={16}
            color={installmentCount > 1 ? colors.income : colors.textMuted}
          />
          <Text
            style={{
              color: installmentCount > 1 ? colors.income : colors.textMuted,
              fontWeight: "bold",
              fontSize: 13,
            }}
          >
            Parcelar
          </Text>
        </TouchableOpacity>
      </View>

      {isRecurring && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginTop: 12 }}
        >
          <View style={{ flexDirection: "row", gap: 8 }}>
            {RECURRING_MONTHS_OPTIONS.map((n) => (
              <TouchableOpacity
                key={n}
                onPress={() => setRecurringMonths(n)}
                style={{
                  backgroundColor:
                    recurringMonths === n ? colors.income : colors.surfaceAlt,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 8,
                }}
              >
                <Text
                  style={{
                    color:
                      recurringMonths === n ? colors.surface : colors.textPrimary,
                    fontWeight: "bold",
                    fontSize: 12,
                  }}
                >
                  {n} meses
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}

      {installmentCount > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginTop: 12 }}
        >
          <View style={{ flexDirection: "row", gap: 8 }}>
            {INSTALLMENT_OPTIONS.map((n) => (
              <TouchableOpacity
                key={n}
                onPress={() => {
                  setCustomCount(null);
                  setInstallmentCount(n);
                }}
                style={{
                  backgroundColor:
                    customCount === null && installmentCount === n ? colors.income : colors.surfaceAlt,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 8,
                }}
              >
                <Text
                  style={{
                    color:
                      customCount === null && installmentCount === n ? colors.surface : colors.textPrimary,
                    fontWeight: "bold",
                    fontSize: 12,
                  }}
                >
                  {n}x
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              onPress={() => typeCustomCount("")}
              accessibilityRole="button"
              accessibilityState={{ selected: customCount !== null }}
              style={{
                backgroundColor: customCount !== null ? colors.income : colors.surfaceAlt,
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 8,
              }}
            >
              <Text style={{ color: customCount !== null ? colors.surface : colors.textPrimary, fontWeight: "bold", fontSize: 12 }}>
                Outro
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {installmentCount > 1 && customCount !== null && (
        <FormField
          label="Número de parcelas"
          hint="De 2 a 99."
          digits
          autoFocus
          value={customCount}
          onChangeText={typeCustomCount}
          placeholder="Ex: 36"
          style={{ marginTop: 12, marginBottom: 0 }}
        />
      )}

      {isRecurring && (
        <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 10 }}>
          Essa transação vai se repetir automaticamente todo mês,
          pelos próximos {recurringMonths} meses.
        </Text>
      )}

      {installmentCount > 1 && hasValidAmount && (
        <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 10 }}>
          {installmentCount}x de{" "}
          {formatCurrencyDisplay(numericAmount / installmentCount)}{" "}
          — valor total: {formatCurrencyDisplay(numericAmount)}
        </Text>
      )}
    </View>
  );
}
