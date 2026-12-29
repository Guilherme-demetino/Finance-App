import { useState } from "react";
import { View } from "react-native";

import { AppButton } from "../common/AppButton";
import { EmptyState } from "../common/EmptyState";
import { MoneyText } from "../common/MoneyText";
import { ScalePressable } from "../common/ScalePressable";
import { FormError, FormField } from "../forms/FormField";
import { Text, makeStyles, useTheme } from "../../theme";
import { usageLevel, usagePercent, type MonthPace } from "../../utils/budget/monthBudget";
import { formatCurrencyInput, formatShortCurrency, parseCurrencyInput, toCurrencyInput } from "../../utils/currency";
import { usageColor } from "./usageColor";

interface MonthlyBudgetCardProps {
  budget: number | null;
  /** Gasto do mês em todas as contas. */
  spent: number;
  pace: MonthPace;
  /** Conta em foco no painel: o orçamento é um só, então o cartão avisa que soma todas. */
  focusedAccount: string | null;
  onSaveBudget: (amount: number) => void;
}

function headline(remaining: number, pace: MonthPace): string {
  if (remaining < 0) return "Passou do orçamento";
  return pace.kind === "past" ? "Sobrou do orçamento" : "Ainda pode gastar";
}

/** O cartão principal do Orçamento: quanto ainda dá para gastar no mês, quanto isso dá por dia e a barra do gasto. */
export function MonthlyBudgetCard({ budget, spent, pace, focusedAccount, onSaveBudget }: MonthlyBudgetCardProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  /** Texto do campo enquanto edita; null = fechado. */
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const startEditing = () => {
    setError(false);
    setDraft(budget ? toCurrencyInput(budget) : "");
  };
  const save = () => {
    const amount = parseCurrencyInput(draft ?? "");
    if (amount === null || amount <= 0) {
      setError(true);
      return;
    }
    onSaveBudget(amount);
    setDraft(null);
  };

  if (draft !== null) {
    return (
      <View style={styles.card}>
        <FormField
          label="Orçamento total do mês"
          value={draft}
          onChangeText={(text) => {
            setError(false);
            setDraft(formatCurrencyInput(text));
          }}
          placeholder="0,00"
          keyboardType="numeric"
          autoFocus
        />
        <FormError message={error ? "Digite um valor maior que zero." : null} />
        <View style={styles.actions}>
          <AppButton label="Cancelar" variant="ghost" size="sm" onPress={() => setDraft(null)} />
          <AppButton label="Salvar" variant="primary" size="sm" onPress={save} accessibilityLabel="Salvar orçamento total" />
        </View>
      </View>
    );
  }

  if (budget === null || budget <= 0) {
    return (
      <View style={styles.card}>
        <EmptyState
          compact
          icon="wallet-outline"
          title="Quanto você quer gastar neste mês?"
          message={
            spent > 0
              ? `Você já gastou ${formatShortCurrency(spent)}. Com um total, o app mostra quanto ainda dá para gastar por dia.`
              : "Com um total, o app mostra quanto ainda dá para gastar por dia."
          }
          actionLabel="Definir orçamento"
          onAction={startEditing}
        />
      </View>
    );
  }

  const remaining = Math.round((budget - spent) * 100) / 100;
  const percent = usagePercent(spent, budget);
  const level = usageLevel(spent, budget);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.label}>{headline(remaining, pace)}</Text>
        <ScalePressable
          style={styles.total}
          onPress={startEditing}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Editar orçamento total, ${formatShortCurrency(budget)}`}
        >
          <Text style={styles.totalText}>{`Total ${formatShortCurrency(budget)}`}</Text>
        </ScalePressable>
      </View>

      <MoneyText
        value={Math.abs(remaining)}
        fontSize={34}
        style={[styles.value, { color: remaining < 0 ? colors.expense : colors.income }]}
      />
      {pace.kind === "current" && remaining > 0 ? (
        <Text style={styles.perDay}>
          {pace.daysLeft === 1
            ? "Hoje é o último dia do mês"
            : `≈ ${formatShortCurrency(remaining / pace.daysLeft)} por dia até ${pace.lastDay}`}
        </Text>
      ) : null}

      <View style={styles.bar}>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.min(percent, 100)}%`, backgroundColor: usageColor(level, colors) }]} />
        </View>
        {pace.kind === "current" ? <View style={[styles.today, { left: `${pace.elapsedPercent}%` }]} /> : null}
      </View>
      <View style={styles.footer}>
        <Text style={styles.detail}>{`Gastou ${formatShortCurrency(spent)} (${percent}%)`}</Text>
        {pace.kind === "current" ? <Text style={styles.detail}>{`Hoje: ${pace.elapsedPercent}% do mês`}</Text> : null}
      </View>
      {pace.kind === "current" ? (
        <Text style={styles.note}>Já conta o que está lançado até o fim do mês.</Text>
      ) : null}
      {focusedAccount ? <Text style={styles.note}>{`Soma todas as contas, não só ${focusedAccount}.`}</Text> : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 16,
    marginBottom: 6,
    gap: 4,
  },
  total: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  totalText: { color: colors.textPrimary, fontSize: 12, fontWeight: "600" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  label: { color: colors.textSecondary, fontSize: 13, fontWeight: "500" },
  value: { fontWeight: "800", letterSpacing: -0.5 },
  perDay: { color: colors.textPrimary, fontSize: 14, fontWeight: "600" },
  bar: { justifyContent: "center", height: 18, marginTop: 8 },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.border, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 5 },
  today: { position: "absolute", width: 2, height: 18, marginLeft: -1, borderRadius: 1, backgroundColor: colors.textPrimary },
  footer: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", columnGap: 12 },
  detail: { color: colors.textSecondary, fontSize: 12 },
  note: { color: colors.textMuted, fontSize: 12 },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
}));
