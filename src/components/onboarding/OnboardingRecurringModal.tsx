import { useState } from "react";
import { View } from "react-native";
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
} from "../../constants/categories";
import type { RecurringDraft, TransactionType } from "../../types";
import { AppButton } from "../common/AppButton";
import { CategoryChips } from "../forms/CategoryChips";
import { TopFormSheet } from "../forms/TopFormSheet";
import { Text, useTheme } from "../../theme";
import { TypeTabs } from "../forms/ChoiceTabs";
import { FormError, FormField, FormGroup } from "../forms/FormField";

interface OnboardingRecurringModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (draft: Omit<RecurringDraft, "id">) => void;
  formatCurrency: (val: string) => string;
  months: number;
}

export function OnboardingRecurringModal({
  visible,
  onClose,
  onSave,
  formatCurrency,
  months,
}: OnboardingRecurringModalProps) {
  const { colors } = useTheme();
  const [type, setType] = useState<TransactionType>("income");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState("");
  const [category, setCategory] = useState(DEFAULT_INCOME_CATEGORIES[0]);
  const [error, setError] = useState<string | null>(null);

  // Reseta o formulário quando o modal abre (durante a renderização, sem setState no effect).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setType("income");
      setTitle("");
      setAmount("");
      setDay("");
      setCategory(DEFAULT_INCOME_CATEGORIES[0]);
      setError(null);
    }
  }

  const handleTypeChange = (next: TransactionType) => {
    setType(next);
    setCategory(
      next === "income"
        ? DEFAULT_INCOME_CATEGORIES[0]
        : DEFAULT_EXPENSE_CATEGORIES[0],
    );
  };

  const handleSave = () => {
    const numericAmount = Number(amount.replace(/\./g, "").replace(",", "."));
    const numericDay = Number(day);
    if (
      !title.trim() ||
      isNaN(numericAmount) ||
      numericAmount <= 0 ||
      !Number.isInteger(numericDay) ||
      numericDay < 1 ||
      numericDay > 31
    ) {
      setError("Preencha o título, o valor e um dia do mês entre 1 e 31.");
      return;
    }

    onSave({
      type,
      title: title.trim(),
      amount: numericAmount,
      day: numericDay,
      category,
    });
  };

  const accentColor = type === "income" ? colors.income : colors.expense;
  const categories =
    type === "income" ? DEFAULT_INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;

  return (
    <TopFormSheet visible={visible} onClose={onClose} title="Receita/Despesa fixa">
      <TypeTabs value={type} onSelect={handleTypeChange} />

      <FormField
        label="Título"
        value={title}
        onChangeText={setTitle}
        placeholder={type === "income" ? "Ex: Salário" : "Ex: Aluguel"}
      />

      <View style={{ flexDirection: "row", gap: 12, marginBottom: 16 }}>
        <FormField
          label="Valor (R$)"
          keyboardType="numeric"
          value={amount}
          onChangeText={(text) => setAmount(formatCurrency(text))}
          placeholder="R$ 0,00"
          style={{ flex: 2, marginBottom: 0 }}
        />

        <FormField
          label="Todo dia"
          digits
          value={day}
          onChangeText={setDay}
          placeholder="5"
          style={{ flex: 1, marginBottom: 0 }}
        />
      </View>

      <FormGroup label="Categoria">
        <CategoryChips
          options={categories}
          selected={category}
          onSelect={setCategory}
          accentColor={accentColor}
        />
      </FormGroup>

      <Text
        style={{
          color: colors.textMuted,
          fontSize: 12,
          lineHeight: 18,
          marginBottom: 20,
        }}
      >
        Repete todo mês, pelos próximos {months} meses, a partir deste
        mês.
      </Text>

      <FormError message={error} />

      <AppButton label="Adicionar" onPress={handleSave} />
    </TopFormSheet>
  );
}
