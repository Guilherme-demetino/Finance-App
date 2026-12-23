import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, ScrollView, TouchableOpacity, View } from "react-native";
import { createTransfer } from "../database/transfers";
import { useAccounts } from "../hooks/useAccounts";
import { Text, TextInput, modalCard, modalScrim, useTheme } from "../theme";
import { formatCurrencyInput, parseCurrencyInput } from "../utils/currency";
import { formatDateToString, parseDateString } from "../utils/dates";
import { AppButton } from "./common/AppButton";
import { CalendarPicker } from "./forms/CalendarPicker";
import { AccountPicker } from "./forms/AccountPicker";

interface TransferModalProps {
  visible: boolean;
  onClose: () => void;
  /** Chamado depois de gravar a transferência com sucesso. */
  onDone: () => void;
}

/** Move dinheiro entre duas contas: vira uma saída numa e uma entrada na outra, sem contar como receita ou despesa. */
export function TransferModal({ visible, onClose, onDone }: TransferModalProps) {
  const theme = useTheme();
  const { colors } = theme;
  const { options, refresh } = useAccounts();
  const [amountText, setAmountText] = useState("");
  const [date, setDate] = useState(() => formatDateToString(new Date()));
  const [fromAccount, setFromAccount] = useState<string | null>(null);
  const [toAccount, setToAccount] = useState<string | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Reseta o formulário toda vez que o modal abre (durante a renderização, sem setState no effect).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setAmountText("");
      setDate(formatDateToString(new Date()));
      setFromAccount(null);
      setToAccount(null);
      setError(null);
      setIsSaving(false);
    }
  }

  if (!visible) return null;

  const amount = parseCurrencyInput(amountText);

  const handleSave = async () => {
    if (!amount || amount <= 0) {
      setError("Insira um valor válido.");
      return;
    }
    if (!fromAccount || !toAccount) {
      setError("Escolha a conta de origem e a de destino.");
      return;
    }
    if (fromAccount === toAccount) {
      setError("A origem e o destino não podem ser a mesma conta.");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await createTransfer({ amount, date, fromAccount, toAccount });
      onDone();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: modalScrim(theme, 0.6), justifyContent: "flex-start", paddingTop: 60 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ ...modalCard(theme), borderRadius: 24, marginHorizontal: 16, padding: 24 }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
            <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: "bold" }}>Transferir entre contas</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={{ marginBottom: 20 }}>
            <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: 8 }}>Valor (R$)</Text>
            <TextInput
              style={{ backgroundColor: colors.surfaceAlt, color: colors.textPrimary, padding: 16, borderRadius: 16, fontSize: 18 }}
              keyboardType="numeric"
              value={amountText}
              onChangeText={(text) => setAmountText(formatCurrencyInput(text))}
              placeholder="0,00"
              placeholderTextColor={colors.textPlaceholder}
            />
          </View>

          <View style={{ marginBottom: 20 }}>
            <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: 8 }}>Data</Text>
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
              <Text style={{ color: colors.textPrimary }}>{date}</Text>
              <Ionicons name="calendar-outline" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <AccountPicker
            label="De"
            options={options}
            selected={fromAccount}
            onSelect={setFromAccount}
            onCreated={refresh}
            style={{ marginBottom: 20 }}
          />

          <AccountPicker
            label="Para"
            options={options}
            selected={toAccount}
            onSelect={setToAccount}
            onCreated={refresh}
            style={{ marginBottom: 20 }}
          />

          {error ? <Text style={{ color: colors.expense, fontSize: 13, marginBottom: 12 }}>{error}</Text> : null}

          <AppButton label="Transferir" onPress={handleSave} disabled={isSaving} />
        </ScrollView>
      </View>

      <CalendarPicker
        visible={showDatePicker}
        value={parseDateString(date)}
        accentColor={colors.accent}
        onClose={() => setShowDatePicker(false)}
        onSelect={(selectedDate) => {
          setShowDatePicker(false);
          setDate(formatDateToString(selectedDate));
        }}
      />
    </Modal>
  );
}
