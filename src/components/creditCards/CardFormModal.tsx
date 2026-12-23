import { useState } from "react";
import { View } from "react-native";

import { DEFAULT_ACCOUNT_NAME } from "../../database/accounts";
import type { CreditCardInput } from "../../database/creditCards";
import { useAccounts } from "../../hooks/useAccounts";
import { Text, makeStyles } from "../../theme";
import type { CreditCardRow } from "../../types";
import { formatCurrencyInput, parseCurrencyInput } from "../../utils/currency";
import { validateCard } from "../../utils/creditCards/creditCards";
import { AppButton } from "../common/AppButton";
import { AccountPicker } from "../forms/AccountPicker";
import { TopFormSheet } from "../forms/TopFormSheet";
import { FormError, FormField } from "../forms/FormField";

interface CardFormModalProps {
  visible: boolean;
  /** Cartão a editar: o formulário abre preenchido com ele. Sem cartão, é o de criar. */
  card?: CreditCardRow | null;
  onClose: () => void;
  onSave: (input: CreditCardInput) => void;
  /** Erro vindo de fora (ex.: falha ao gravar), mostrado abaixo dos campos. */
  errorMessage?: string | null;
}

const useFieldStyles = makeStyles(({ colors }) => ({
  hint: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 16 },
  row: { flexDirection: "row", gap: 12, marginBottom: 8 },
  field: { marginBottom: 16 },
}));

const toDayNumber = (text: string) => (text.trim() === "" ? NaN : Number(text));

/** Formulário do cartão: nome, dia de fechamento, dia de vencimento e limite (opcional). */
export function CardFormModal({ visible, card = null, onClose, onSave, errorMessage = null }: CardFormModalProps) {
  const styles = useFieldStyles();
  const [name, setName] = useState("");
  const [closingDay, setClosingDay] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [limit, setLimit] = useState("");
  const [account, setAccount] = useState(DEFAULT_ACCOUNT_NAME);
  const [error, setError] = useState<string | null>(null);
  const { options: accountOptions, refresh: refreshAccounts } = useAccounts();

  const isEditing = card !== null;

  // Prepara o formulário quando abre (durante a renderização, sem setState no effect).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setName(card?.name ?? "");
      setClosingDay(card ? String(card.closing_day) : "");
      setDueDay(card ? String(card.due_day) : "");
      setLimit(card?.credit_limit != null ? formatCurrencyInput(String(Math.round(card.credit_limit * 100))) : "");
      setAccount(card?.account || DEFAULT_ACCOUNT_NAME);
      setError(null);
    }
  }

  const handleSave = () => {
    const input: CreditCardInput = {
      name: name.trim(),
      closingDay: toDayNumber(closingDay),
      dueDay: toDayNumber(dueDay),
      limit: parseCurrencyInput(limit),
      account,
    };
    const problem = validateCard(input);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    onSave(input);
  };

  const shownError = error ?? errorMessage;

  return (
    <TopFormSheet visible={visible} onClose={onClose} title={isEditing ? "Editar cartão" : "Novo cartão"}>
      <FormField label="Nome do cartão" value={name} onChangeText={setName} placeholder="Ex: Nubank, Inter" />

      <View style={styles.row}>
        <FormField
          label="Dia do fechamento"
          digits
          value={closingDay}
          onChangeText={setClosingDay}
          placeholder="Ex: 28"
          style={{ flex: 1, marginBottom: 0 }}
        />
        <FormField
          label="Dia do vencimento"
          digits
          value={dueDay}
          onChangeText={setDueDay}
          placeholder="Ex: 5"
          style={{ flex: 1, marginBottom: 0 }}
        />
      </View>
      <Text style={styles.hint}>
        Compras feitas até o dia do fechamento entram na fatura que fecha naquele mês; as seguintes, na fatura do mês
        seguinte.
        {isEditing ? " Mudar os dias vale só para compras novas: as já lançadas ficam nas faturas em que estão." : ""}
      </Text>

      <FormField
        label="Limite (opcional)"
        keyboardType="numeric"
        value={limit}
        onChangeText={(text) => setLimit(formatCurrencyInput(text))}
        accessibilityLabel="Limite do cartão"
        placeholder="R$ 0,00"
      />

      <View style={styles.field}>
        <AccountPicker
          label="Conta que paga a fatura"
          options={accountOptions}
          selected={account}
          onSelect={setAccount}
          onCreated={refreshAccounts}
          style={{ marginBottom: 0 }}
        />
        {isEditing && (
          <Text style={styles.hint}>Mudar a conta vale só para compras novas: as já lançadas não mudam.</Text>
        )}
      </View>

      <FormError message={shownError} />

      <AppButton label={isEditing ? "Salvar alterações" : "Criar cartão"} onPress={handleSave} />
    </TopFormSheet>
  );
}
