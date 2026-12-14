import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { ActivityIndicator, ScrollView, TouchableOpacity, View } from "react-native";

import { Text, TextInput, useTheme } from "../../theme";
import { formatDateToString, parseDateString } from "../../utils/dates";
import { CalendarPicker } from "../forms/CalendarPicker";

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

export interface ChipOption {
  key: string;
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Bolinha e contorno na cor (contas); sem cor, contorno fino do tema (categorias). */
  color?: string;
  /** Lixeira dentro da ficha (só para o que o usuário criou). */
  onDelete?: () => void;
}

interface ChipPickerProps {
  label: string;
  options: ChipOption[];
  onCreate: () => void;
  loading?: boolean;
}

/** Linha de fichas que desliza para o lado (categorias, contas), com "+ Nova" no começo. */
export function ChipPicker({ label, options, onCreate, loading = false }: ChipPickerProps) {
  const { colors } = useTheme();
  const chip = {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    flexDirection: "row" as const,
    alignItems: "center" as const,
  };
  const chipText = { color: colors.textPrimary, fontSize: 12, fontWeight: "bold" as const };

  return (
    <View style={{ marginBottom: 24 }}>
      <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: 10 }}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          <TouchableOpacity onPress={onCreate} style={[chip, { gap: 4 }]}>
            <Ionicons name="add" size={14} color={colors.textPrimary} />
            <Text style={chipText}>Nova</Text>
          </TouchableOpacity>

          {loading && <ActivityIndicator size="small" color={colors.textMuted} />}

          {options.map((option) => (
            <TouchableOpacity
              key={option.key}
              onPress={option.onPress}
              style={[chip, { gap: 6, opacity: option.selected ? 1 : 0.5 }, option.color ? { borderColor: option.color } : null]}
            >
              {option.color ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: option.color }} /> : null}
              <Text style={chipText}>{option.label}</Text>
              {option.onDelete && (
                <TouchableOpacity onPress={option.onDelete} hitSlop={8}>
                  <Ionicons name="trash-outline" size={14} color={colors.expense} />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
