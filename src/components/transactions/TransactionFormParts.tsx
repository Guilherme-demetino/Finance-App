import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { ActivityIndicator, TouchableOpacity, View } from "react-native";

import { Text, TextInput, useTheme } from "../../theme";
import { formatDateToString, parseDateString } from "../../utils/dates";
import { CalendarPicker } from "../forms/CalendarPicker";
import { SettingsSwitch } from "../settings/Settings";

type TransactionType = "income" | "expense";

/** Abas Receita / Despesa do formulário de transação. */
export function TransactionTypeTabs({ value, onSelect }: { value: TransactionType; onSelect: (type: TransactionType) => void }) {
  const { colors } = useTheme();
  const tabs: { type: TransactionType; label: string; color: string }[] = [
    { type: "income", label: "Receita", color: colors.income },
    { type: "expense", label: "Despesa", color: colors.expense },
  ];
  return (
    <View style={{ flexDirection: "row", gap: 12, marginBottom: 20 }}>
      {tabs.map((tab) => {
        const active = value === tab.type;
        return (
          <TouchableOpacity
            key={tab.type}
            style={{
              flex: 1,
              padding: 12,
              borderRadius: 16,
              alignItems: "center",
              backgroundColor: active ? `${tab.color}26` : colors.surfaceAlt,
              borderWidth: 1,
              borderColor: active ? tab.color : colors.surfaceAlt,
            }}
            onPress={() => onSelect(tab.type)}
          >
            <Text style={{ color: active ? tab.color : colors.textMuted, fontWeight: "bold" }}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

interface ReceiptScanButtonsProps {
  isScanning: boolean;
  error: string | null;
  onCamera: () => void;
  onLibrary: () => void;
}

/** "Fotografar recibo" e o botão da galeria, com a explicação e o erro da leitura. */
export function ReceiptScanButtons({ isScanning, error, onCamera, onLibrary }: ReceiptScanButtonsProps) {
  const { colors } = useTheme();
  const button = {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: 6,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingVertical: 10,
    opacity: isScanning ? 0.6 : 1,
  };
  return (
    <View style={{ marginBottom: 16 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TouchableOpacity onPress={onCamera} disabled={isScanning} style={[button, { flex: 1 }]} accessibilityRole="button">
          <Ionicons name="camera-outline" size={16} color={colors.textPrimary} />
          <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: "600" }}>Fotografar recibo</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onLibrary}
          disabled={isScanning}
          style={[button, { paddingHorizontal: 14 }]}
          accessibilityRole="button"
          accessibilityLabel="Escolher foto do recibo na galeria"
        >
          {isScanning ? (
            <ActivityIndicator size="small" color={colors.textPrimary} />
          ) : (
            <Ionicons name="image-outline" size={16} color={colors.textPrimary} />
          )}
        </TouchableOpacity>
      </View>
      <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 6 }}>
        Lê o valor, a data e a loja do recibo e preenche os campos abaixo — sempre dá para conferir e editar antes de
        salvar.
      </Text>
      {error && <Text style={{ color: colors.expense, fontSize: 12, marginTop: 6 }}>{error}</Text>}
    </View>
  );
}

interface PaidSwitchProps {
  type: "income" | "expense";
  value: boolean;
  onChange: (value: boolean) => void;
  /** Recorrente ou parcelada: a chave só fala do primeiro mês. */
  repeats: boolean;
}

/** Chave "Já paguei" / "Já recebi": é o que a tela Contas do mês mostra como concluído ou pendente. */
export function PaidSwitch({ type, value, onChange, repeats }: PaidSwitchProps) {
  const { colors } = useTheme();
  const label = type === "income" ? "Já recebi" : "Já paguei";
  const hint = repeats
    ? "Vale para o primeiro mês. Os próximos ficam pendentes até você marcar."
    : value
      ? null
      : "Fica pendente em Contas do mês até você marcar.";
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 24 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "600" }}>{label}</Text>
        {hint ? <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>{hint}</Text> : null}
      </View>
      <SettingsSwitch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

interface TransactionMainFieldsProps {
  title: string;
  onChangeTitle: (title: string) => void;
  amount: string;
  /** Recebe o texto já formatado como dinheiro. */
  onChangeAmount: (amount: string) => void;
  formatCurrency: (value: string) => string;
  date: string;
  onChangeDate: (date: string) => void;
  /** Cor de destaque do calendário (verde em receita, vermelho em despesa). */
  accentColor: string;
}

/** Título, valor e data (com o calendário) da transação. */
export function TransactionMainFields({
  title,
  onChangeTitle,
  amount,
  onChangeAmount,
  formatCurrency,
  date,
  onChangeDate,
  accentColor,
}: TransactionMainFieldsProps) {
  const { colors } = useTheme();
  const [showDatePicker, setShowDatePicker] = useState(false);
  const label = { color: colors.textMuted, fontSize: 13, marginBottom: 8 };
  const input = { backgroundColor: colors.surfaceAlt, color: colors.textPrimary, padding: 16, borderRadius: 16 };

  return (
    <>
      <View style={{ marginBottom: 16 }}>
        <Text style={label}>Título</Text>
        <TextInput
          style={input}
          value={title}
          onChangeText={onChangeTitle}
          placeholder="Ex: Supermercado"
          placeholderTextColor={colors.textPlaceholder}
        />
      </View>

      <View style={{ marginBottom: 16 }}>
        <Text style={label}>Valor (R$)</Text>
        <TextInput
          style={[input, { fontSize: 18 }]}
          keyboardType="numeric"
          value={amount}
          onChangeText={(text) => onChangeAmount(formatCurrency(text))}
          placeholder="0,00"
          placeholderTextColor={colors.textPlaceholder}
        />
      </View>

      <View style={{ marginBottom: 16 }}>
        <Text style={label}>Data</Text>
        <TouchableOpacity
          onPress={() => setShowDatePicker(true)}
          style={{
            backgroundColor: colors.surfaceAlt,
            padding: 16,
            borderRadius: 16,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ color: colors.textPrimary }}>{date || "DD/MM/AAAA"}</Text>
          <Ionicons name="calendar-outline" size={20} color={colors.textMuted} />
        </TouchableOpacity>
        <CalendarPicker
          visible={showDatePicker}
          value={parseDateString(date)}
          accentColor={accentColor}
          onClose={() => setShowDatePicker(false)}
          onSelect={(selectedDate) => {
            setShowDatePicker(false);
            onChangeDate(formatDateToString(selectedDate));
          }}
        />
      </View>
    </>
  );
}
