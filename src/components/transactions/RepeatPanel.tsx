import { useState } from "react";
import { View } from "react-native";

import { useTransactionForm } from "../../context/TransactionFormContext";
import { makeStyles, Text, useTheme } from "../../theme";
import { parseCurrencyInput } from "../../utils/currency";
import { addMonthsToDateString } from "../../utils/dates";
import { REPEAT_COUNTS, repeatLabel } from "../../utils/repeatLabel";
import { AppButton } from "../common/AppButton";
import { ChoiceTabs } from "../forms/ChoiceTabs";
import { FormField } from "../forms/FormField";
import { Pill } from "../forms/Pill";

type Mode = "once" | "installment" | "recurring";

const MIN_INSTALLMENTS = 2;

/** Uma vez, parcelado ou todo mês, no lugar do teclado do lançamento rápido. */
export function RepeatPanel({ onDone }: { onDone: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const form = useTransactionForm();
  const { isRecurring, recurringMonths, installmentCount, transactionDate, transactionType } = form;
  // Texto do campo "Outro" (null = escolhendo pelas fichas). Reabrir com um número fora delas volta para o campo.
  const [customCount, setCustomCount] = useState<string | null>(() =>
    installmentCount > 1 && !REPEAT_COUNTS.includes(installmentCount) ? String(installmentCount) : null,
  );

  const mode: Mode = isRecurring ? "recurring" : installmentCount > 1 ? "installment" : "once";
  const selectMode = (next: Mode) => {
    if (next === mode) return;
    setCustomCount(null);
    form.setIsRecurring(next === "recurring");
    form.setInstallmentCount(next === "installment" ? MIN_INSTALLMENTS : 1);
  };
  const pickInstallments = (count: number) => {
    setCustomCount(null);
    form.setInstallmentCount(count);
  };
  const typeCustomCount = (text: string) => {
    setCustomCount(text);
    // Vazio ou 1 não é parcelar: fica no mínimo até completar o número, e o resumo mostra isso.
    form.setInstallmentCount(Math.max(MIN_INSTALLMENTS, Number(text)));
  };

  const count = isRecurring ? recurringMonths : installmentCount;
  const lastDate = addMonthsToDateString(transactionDate, count - 1);
  const paidLabel = transactionType === "income" ? "Já recebi" : "Já paguei";

  return (
    <>
      <ChoiceTabs
        value={mode}
        onSelect={selectMode}
        options={[
          { key: "once", label: "Uma vez", color: colors.accent },
          { key: "installment", label: "Parcelar", color: colors.accent },
          { key: "recurring", label: "Todo mês", color: colors.accent },
        ]}
      />

      {mode === "once" ? null : (
        <>
          <Text style={styles.summary}>{repeatLabel(form, parseCurrencyInput(form.transactionAmount) ?? 0)}</Text>
          <View style={styles.counts}>
            {REPEAT_COUNTS.map((n) =>
              isRecurring ? (
                <Pill
                  key={n}
                  label={`${n} meses`}
                  selected={recurringMonths === n}
                  onPress={() => form.setRecurringMonths(n)}
                />
              ) : (
                <Pill
                  key={n}
                  label={`${n}x`}
                  selected={customCount === null && installmentCount === n}
                  onPress={() => pickInstallments(n)}
                />
              ),
            )}
            {isRecurring ? null : (
              <Pill label="Outro" selected={customCount !== null} onPress={() => typeCustomCount("")} />
            )}
          </View>
          {customCount === null ? null : (
            <FormField
              label="Número de parcelas"
              hint="De 2 a 99."
              digits
              autoFocus
              value={customCount}
              onChangeText={typeCustomCount}
              placeholder="Ex: 36"
              onSubmitEditing={onDone}
            />
          )}
          <Text style={styles.hint}>
            {`${isRecurring ? "O último mês" : "A última parcela"} cai em ${lastDate}. “${paidLabel}” vale só para o primeiro mês.`}
          </Text>
        </>
      )}

      <AppButton label="Pronto" onPress={onDone} />
    </>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  summary: { color: colors.accent, fontSize: 15, fontWeight: "700", textAlign: "center", marginBottom: 12 },
  counts: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  hint: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 14 },
}));
