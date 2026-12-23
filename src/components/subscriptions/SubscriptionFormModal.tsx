import { useState } from "react";
import { TouchableOpacity, View } from "react-native";

import { DEFAULT_EXPENSE_CATEGORIES, PIX_CATEGORY } from "../../constants/categories";
import { Text, makeStyles, useTheme } from "../../theme";
import type { SubscriptionRow } from "../../types";
import { formatCurrencyInput, parseCurrencyInput } from "../../utils/currency";
import { CYCLE_LABELS, validateSubscription, type SubscriptionInput } from "../../utils/subscriptions";
import { AppButton } from "../common/AppButton";
import { CategoryChips } from "../forms/CategoryChips";
import { TopFormSheet } from "../forms/TopFormSheet";
import { FormError, FormField, FormGroup } from "../forms/FormField";

interface SubscriptionFormModalProps {
  visible: boolean;
  /** Assinatura a editar: o formulário abre preenchido com ela. Sem ela, é o de criar. */
  subscription?: SubscriptionRow | null;
  onClose: () => void;
  onSave: (input: SubscriptionInput) => void;
  /** Erro vindo de fora (ex.: falha ao gravar). */
  errorMessage?: string | null;
}

const CATEGORY_OPTIONS = [...DEFAULT_EXPENSE_CATEGORIES.filter((name) => name !== PIX_CATEGORY), "Outros"];

const useFieldStyles = makeStyles(({ colors }) => ({
  row: { flexDirection: "row", gap: 12, marginBottom: 16 },
  chipRow: { flexDirection: "row", gap: 8 },
  chip: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.surfaceAlt,
    minHeight: 44,
    justifyContent: "center",
  },
  chipSelected: { borderColor: colors.accent, backgroundColor: `${colors.accent}26` },
  chipText: { color: colors.textPrimary, fontSize: 14, fontWeight: "600" },
}));

const toNumber = (text: string) => (text.trim() === "" ? NaN : Number(text));

/** Formulário da assinatura: nome, valor, mensal ou anual, dia da cobrança (e mês, se anual), categoria e como aparece na cobrança. */
export function SubscriptionFormModal({ visible, subscription = null, onClose, onSave, errorMessage = null }: SubscriptionFormModalProps) {
  const { colors } = useTheme();
  const styles = useFieldStyles();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [billingDay, setBillingDay] = useState("");
  const [billingMonth, setBillingMonth] = useState("");
  const [category, setCategory] = useState("Lazer");
  const [matchText, setMatchText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const isEditing = subscription !== null;

  // Prepara o formulário quando abre (durante a renderização, sem setState no effect).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setName(subscription?.name ?? "");
      setAmount(subscription ? formatCurrencyInput(String(Math.round(subscription.amount * 100))) : "");
      setCycle(subscription?.cycle ?? "monthly");
      setBillingDay(subscription ? String(subscription.billing_day) : "");
      setBillingMonth(subscription?.billing_month ? String(subscription.billing_month) : "");
      setCategory(subscription?.category ?? "Lazer");
      setMatchText(subscription?.match_text ?? "");
      setError(null);
    }
  }

  const handleSave = () => {
    const input: SubscriptionInput = {
      name: name.trim(),
      amount: parseCurrencyInput(amount),
      cycle,
      billingDay: toNumber(billingDay),
      billingMonth: cycle === "yearly" ? toNumber(billingMonth) : null,
      category,
      matchText,
    };
    const problem = validateSubscription(input);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    onSave(input);
  };

  const shownError = error ?? errorMessage;

  return (
    <TopFormSheet visible={visible} onClose={onClose} title={isEditing ? "Editar assinatura" : "Nova assinatura"}>
      <FormField
        label="Nome"
        value={name}
        onChangeText={setName}
        accessibilityLabel="Nome da assinatura"
        placeholder="Ex: Netflix, Spotify, Academia"
      />

      <FormField
        label="Valor (R$)"
        keyboardType="numeric"
        value={amount}
        onChangeText={(text) => setAmount(formatCurrencyInput(text))}
        accessibilityLabel="Valor da assinatura"
        placeholder="R$ 0,00"
        hint={isEditing ? "Mudar o valor registra um reajuste no histórico da assinatura." : null}
      />

      <FormGroup label="Cobrança">
        <View style={styles.chipRow}>
          {(["monthly", "yearly"] as const).map((option) => {
            const selected = cycle === option;
            return (
              <TouchableOpacity
                key={option}
                onPress={() => setCycle(option)}
                style={[styles.chip, selected && styles.chipSelected]}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`Cobrança ${CYCLE_LABELS[option].toLowerCase()}`}
              >
                <Text style={styles.chipText}>{CYCLE_LABELS[option]}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </FormGroup>

      <View style={styles.row}>
        <FormField
          label="Dia da cobrança"
          digits
          value={billingDay}
          onChangeText={setBillingDay}
          placeholder="Ex: 5"
          style={{ flex: 1, marginBottom: 0 }}
        />
        {cycle === "yearly" ? (
          <FormField
            label="Mês (1 a 12)"
            digits
            value={billingMonth}
            onChangeText={setBillingMonth}
            accessibilityLabel="Mês da cobrança"
            placeholder="Ex: 8"
            style={{ flex: 1, marginBottom: 0 }}
          />
        ) : null}
      </View>

      <FormGroup label="Categoria">
        <CategoryChips options={CATEGORY_OPTIONS} selected={category} onSelect={setCategory} accentColor={colors.accent} />
      </FormGroup>

      <FormField
        label="Como aparece na cobrança (opcional)"
        value={matchText}
        onChangeText={setMatchText}
        accessibilityLabel="Texto da cobrança"
        placeholder="Ex: NETFLIX.COM"
        hint="O app compara o valor com as suas despesas que tenham esse texto (ou o nome) para avisar de reajuste."
      />

      <FormError message={shownError} />

      <AppButton label={isEditing ? "Salvar alterações" : "Criar assinatura"} onPress={handleSave} />
    </TopFormSheet>
  );
}
