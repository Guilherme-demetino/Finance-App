import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { TouchableOpacity, View } from "react-native";

import { makeStyles, Text, useTheme } from "../../theme";
import { planAmounts, type MonthPlan, type MonthPlanResult, type PlanSource } from "../../utils/budget/monthPlan";
import { formatShortCurrency } from "../../utils/currency";
import { AppButton, IconButton } from "../common/AppButton";
import { AmountSheet } from "../forms/AmountSheet";
import { TopFormSheet } from "../forms/TopFormSheet";

const STEP = 50;
const INCOME_STEP = 100;
const RESERVE = "Sem meta";

interface MonthPlanSheetProps {
  plan: MonthPlan;
  onUse: (result: MonthPlanResult) => void;
  onDismiss: () => void;
  onClose: () => void;
}

const cents = (value: number) => Math.round(value * 100) / 100;

/** Montar o orçamento do mês: parte da média ou do mês anterior, ajusta o que quiser e confirma. Montado só enquanto aberto. */
export function MonthPlanSheet({ plan, onUse, onDismiss, onClose }: MonthPlanSheetProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [source, setSource] = useState<PlanSource>(plan.sources[0]);
  const [amounts, setAmounts] = useState(() => planAmounts(plan, plan.sources[0]));
  const [reserve, setReserve] = useState(plan.reserve[plan.sources[0]]);
  const [income, setIncome] = useState(plan.income);
  /** O que está sendo digitado no teclado grande: a renda, a reserva ou a posição de uma categoria. */
  const [typing, setTyping] = useState<"income" | "reserve" | number | null>(null);

  const monthName = plan.target.name.toLowerCase();
  const lastName = plan.lastName.toLowerCase();
  const sumOf = (from: PlanSource) => cents(planAmounts(plan, from).reduce((sum, value) => sum + value, plan.reserve[from]));
  const total = cents(amounts.reduce((sum, value) => sum + value, reserve));
  const left = cents(income - total);

  const pick = (next: PlanSource) => {
    setSource(next);
    setAmounts(planAmounts(plan, next));
    setReserve(plan.reserve[next]);
  };
  const setAmount = (index: number, value: number) =>
    setAmounts((current) => current.map((amount, i) => (i === index ? value : amount)));

  const field =
    typing === null
      ? null
      : typing === "income"
        ? { title: "Renda prevista", value: income, save: setIncome }
        : typing === "reserve"
          ? { title: RESERVE, value: reserve, save: setReserve }
          : { title: plan.rows[typing].category, value: amounts[typing], save: (value: number) => setAmount(typing, value) };

  return (
    <>
      <TopFormSheet
        visible
        onClose={onClose}
        title={`Orçamento de ${monthName}`}
        footer={
          <View>
            <AppButton
              label={total > 0 ? `Usar ${formatShortCurrency(total)} em ${monthName}` : "Coloque algum valor"}
              variant={total > 0 ? "primary" : "secondary"}
              disabled={total <= 0}
              onPress={() =>
                onUse({
                  total,
                  // Zerada: só grava se havia meta (senão a que repete voltaria a valer nesse mês).
                  goals: plan.rows
                    .map((row, index) => ({ category: row.category, amount: amounts[index], had: row.current !== null }))
                    .filter(({ amount, had }) => amount > 0 || had)
                    .map(({ category, amount }) => ({ category, amount })),
                })
              }
              style={total > 0 ? { backgroundColor: colors.income, borderColor: colors.income } : undefined}
            />
            <AppButton label="Agora não" variant="ghost" onPress={onDismiss} />
          </View>
        }
      >
        <Text style={styles.label}>Começar de onde?</Text>
        {plan.sources.map((option) => {
          const isPicked = option === source;
          return (
            <TouchableOpacity
              key={option}
              style={[styles.option, isPicked && styles.optionPicked]}
              onPress={() => pick(option)}
              accessibilityRole="radio"
              accessibilityState={{ checked: isPicked }}
              accessibilityLabel={option === "average" ? "Média dos últimos 3 meses" : `Repetir ${lastName}`}
              accessibilityValue={{ text: formatShortCurrency(sumOf(option)) }}
            >
              <Ionicons name={option === "average" ? "stats-chart-outline" : "copy-outline"} size={18} color={isPicked ? colors.accent : colors.textMuted} />
              <Text style={styles.optionText}>{option === "average" ? "Média dos últimos 3 meses" : `Repetir ${lastName}`}</Text>
              <Text style={styles.optionValue}>{formatShortCurrency(sumOf(option))}</Text>
            </TouchableOpacity>
          );
        })}

        <View style={styles.card}>
          <StepRow
            name="Renda prevista"
            detail={plan.income > 0 ? "Média do que entrou" : "Quanto costuma entrar"}
            value={income}
            step={INCOME_STEP}
            onChange={setIncome}
            onType={() => setTyping("income")}
          />
          {income > 0 ? (
            <>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    { width: `${Math.min(100, (total / income) * 100)}%`, backgroundColor: left < 0 ? colors.expense : colors.accent },
                  ]}
                />
              </View>
              <View style={styles.summary}>
                <Text style={styles.detail}>{`Para gastar ${formatShortCurrency(total)}`}</Text>
                <Text style={[styles.left, { color: left < 0 ? colors.expense : colors.income }]}>
                  {left < 0 ? `Passa ${formatShortCurrency(-left)} da renda` : `Sobra ${formatShortCurrency(left)}`}
                </Text>
              </View>
            </>
          ) : null}
        </View>

        <View style={styles.card}>
          {plan.rows.map((row, index) => (
            <StepRow
              key={row.category}
              name={row.category}
              color={row.color}
              detail={
                row.last !== null
                  ? `${lastName.slice(0, 3)} ${formatShortCurrency(row.last)}`
                  : row.current !== null
                    ? `Meta atual ${formatShortCurrency(row.current)}`
                    : "Ainda sem meta"
              }
              value={amounts[index]}
              step={STEP}
              onChange={(value) => setAmount(index, value)}
              onType={() => setTyping(index)}
            />
          ))}
          <StepRow
            name={RESERVE}
            color={colors.textMuted}
            detail="Reserva para o resto"
            value={reserve}
            step={STEP}
            onChange={setReserve}
            onType={() => setTyping("reserve")}
          />
        </View>
      </TopFormSheet>

      {field ? (
        <AmountSheet
          title={field.title}
          initial={field.value}
          hint={(value) => (value > 0 ? `Em ${monthName}` : "Digite o valor")}
          action="Usar"
          actionLabel={`Usar esse valor em ${field.title}`}
          onSave={(value) => {
            field.save(value);
            setTyping(null);
          }}
          onClose={() => setTyping(null)}
        />
      ) : null}
    </>
  );
}

interface StepRowProps {
  name: string;
  detail: string;
  color?: string;
  value: number;
  step: number;
  onChange: (value: number) => void;
  onType: () => void;
}

function StepRow({ name, detail, color, value, step, onChange, onType }: StepRowProps) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
      <View style={styles.texts}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
      <IconButton icon="remove" style={styles.step} onPress={() => onChange(Math.max(0, cents(value - step)))} accessibilityLabel={`Diminuir ${name} em R$ ${step}`} />
      <TouchableOpacity
        style={styles.value}
        onPress={onType}
        accessibilityRole="button"
        accessibilityLabel={`Digitar ${name}, ${formatShortCurrency(value)}`}
      >
        <Text style={styles.valueText} numberOfLines={1} adjustsFontSizeToFit>
          {formatShortCurrency(value)}
        </Text>
      </TouchableOpacity>
      <IconButton icon="add" style={styles.step} onPress={() => onChange(cents(value + step))} accessibilityLabel={`Aumentar ${name} em R$ ${step}`} />
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  label: { color: colors.textMuted, fontSize: 13, marginBottom: 8 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  optionPicked: { borderColor: colors.accent },
  optionText: { flex: 1, minWidth: 0, color: colors.textPrimary, fontSize: 14, fontWeight: "600" },
  optionValue: { color: colors.textSecondary, fontSize: 12 },
  card: {
    marginTop: 6,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8 },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 2 },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textPrimary, fontSize: 14, fontWeight: "600" },
  detail: { color: colors.textMuted, fontSize: 12 },
  step: { width: 36, height: 36 },
  value: { minWidth: 64, minHeight: 44, justifyContent: "center", alignItems: "center" },
  valueText: { color: colors.textPrimary, fontSize: 14, fontWeight: "700" },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.income, overflow: "hidden", marginTop: 4 },
  fill: { height: "100%" },
  summary: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", columnGap: 12, marginVertical: 8 },
  left: { fontSize: 12, fontWeight: "700" },
}));
