import { useState } from "react";
import { View } from "react-native";
import { DEFAULT_EXPENSE_CATEGORIES } from "../../constants/categories";
import type { InstallmentDraft } from "../../types";
import { formatDateToString } from "../../utils/dates";
import { AppButton } from "../common/AppButton";
import { CategoryChips } from "../forms/CategoryChips";
import { TopFormSheet } from "../forms/TopFormSheet";
import { Text, useTheme } from "../../theme";
import { DateField } from "../forms/DateField";
import { FormError, FormField, FormGroup } from "../forms/FormField";

interface OnboardingInstallmentModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (draft: Omit<InstallmentDraft, "id">) => void;
  formatCurrency: (val: string) => string;
}

const MAX_INSTALLMENTS = 60;

export function OnboardingInstallmentModal({
  visible,
  onClose,
  onSave,
  formatCurrency,
}: OnboardingInstallmentModalProps) {
  const { colors } = useTheme();
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [current, setCurrent] = useState("");
  const [total, setTotal] = useState("");
  const [firstDate, setFirstDate] = useState("");
  const [category, setCategory] = useState(DEFAULT_EXPENSE_CATEGORIES[0]);
  const [error, setError] = useState<string | null>(null);

  // Reseta o formulário quando o modal abre (durante a renderização, sem setState no effect).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setTitle("");
      setAmount("");
      setCurrent("");
      setTotal("");
      setFirstDate(formatDateToString(new Date()));
      setCategory(DEFAULT_EXPENSE_CATEGORIES[0]);
      setError(null);
    }
  }

  const numericCurrent = Number(current);
  const numericTotal = Number(total);
  const hasValidCounts =
    Number.isInteger(numericCurrent) &&
    Number.isInteger(numericTotal) &&
    numericTotal >= 2 &&
    numericTotal <= MAX_INSTALLMENTS &&
    numericCurrent >= 1 &&
    numericCurrent <= numericTotal;
  const remaining = hasValidCounts ? numericTotal - numericCurrent + 1 : 0;

  const handleSave = () => {
    const numericAmount = Number(amount.replace(/\./g, "").replace(",", "."));
    if (!title.trim() || isNaN(numericAmount) || numericAmount <= 0) {
      setError("Preencha o título e o valor de cada parcela.");
      return;
    }
    if (!hasValidCounts) {
      setError(
        `Informe a próxima parcela e o total (de 2 a ${MAX_INSTALLMENTS}), com a próxima parcela não maior que o total.`,
      );
      return;
    }

    onSave({
      title: title.trim(),
      installmentAmount: numericAmount,
      startNumber: numericCurrent,
      total: numericTotal,
      firstDate,
      category,
    });
  };

  return (
    <TopFormSheet visible={visible} onClose={onClose} title="Compra parcelada">
      <FormField label="Título" value={title} onChangeText={setTitle} placeholder="Ex: Celular" />

      <FormField
        label="Valor de cada parcela (R$)"
        keyboardType="numeric"
        value={amount}
        onChangeText={(text) => setAmount(formatCurrency(text))}
        placeholder="R$ 0,00"
      />

      <View style={{ flexDirection: "row", gap: 12, marginBottom: 16 }}>
        <FormField
          label="Próxima parcela"
          digits
          value={current}
          onChangeText={setCurrent}
          placeholder="Ex: 3"
          style={{ flex: 1, marginBottom: 0 }}
        />

        <FormField
          label="Total de parcelas"
          digits
          value={total}
          onChangeText={setTotal}
          placeholder="Ex: 10"
          style={{ flex: 1, marginBottom: 0 }}
        />
      </View>

      <DateField label="Data da próxima parcela" value={firstDate} onChange={setFirstDate} accentColor={colors.expense} />

      <FormGroup label="Categoria">
        <CategoryChips
          options={DEFAULT_EXPENSE_CATEGORIES}
          selected={category}
          onSelect={setCategory}
          accentColor={colors.expense}
        />
      </FormGroup>

      {hasValidCounts ? (
        <Text
          style={{
            color: colors.textSecondary,
            fontSize: 12,
            lineHeight: 18,
            marginBottom: 20,
          }}
        >
          Vamos lançar {remaining} {remaining === 1 ? "parcela" : "parcelas"}
          : da {numericCurrent}/{numericTotal} até a {numericTotal}/
          {numericTotal}.
        </Text>
      ) : (
        <View style={{ height: 4 }} />
      )}

      <FormError message={error} />

      <AppButton label="Adicionar" onPress={handleSave} />
    </TopFormSheet>
  );
}
