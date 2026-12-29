import { TouchableOpacity, View } from "react-native";

import { useLoadingPlaceholder } from "../../hooks/useLoadingPlaceholder";
import { Text, makeStyles, useTheme } from "../../theme";
import type { SavingsGoalRow } from "../../types";
import { formatShortCurrency } from "../../utils/currency";
import { hasTarget, isDeadlineThisMonth, monthlyDepositNeeded, monthsUntilDeadline, savingsProgress } from "../../utils/savings/savings";
import { expectedSavingsPercent, savingsOutlook, shortOutlook } from "../../utils/savings/savingsOutlook";
import { BudgetSection } from "../budget/BudgetSection";
import { AppButton } from "../common/AppButton";
import { EmptyState } from "../common/EmptyState";
import { SkeletonRows } from "../common/Skeleton";

interface SavingsGoalsCardProps {
  goals: SavingsGoalRow[];
  isLoading: boolean;
  onOpenCreate: () => void;
  onOpenDeposit: (goal: SavingsGoalRow) => void;
  /** Toque no cartão: o formulário tem a previsão por extenso e o excluir. */
  onEdit: (goal: SavingsGoalRow) => void;
  /** O dia de "hoje" para a projeção (nos testes é fixo). */
  today?: Date;
}

/** As metas de economia em blocos, dois por linha: quanto já guardou, quanto falta e o botão de guardar. */
export function SavingsGoalsCard({ goals, isLoading, onOpenCreate, onOpenDeposit, onEdit, today }: SavingsGoalsCardProps) {
  const styles = useStyles();
  const showPlaceholder = useLoadingPlaceholder(isLoading, goals.length > 0);

  // Resumo de todas as metas juntas (só faz sentido com mais de uma).
  const totalSaved = goals.reduce((sum, goal) => sum + Math.min(goal.saved_amount, goal.target_amount), 0);
  const totalTarget = goals.reduce((sum, goal) => sum + goal.target_amount, 0);
  const totalPercent = Math.floor(savingsProgress(totalSaved, totalTarget));
  // Com uma caixinha sem meta no meio não há porcentagem do conjunto: só quanto há guardado.
  const summary = goals.every(hasTarget)
    ? `Todas as metas: ${formatShortCurrency(totalSaved)} de ${formatShortCurrency(totalTarget)} (${totalPercent}%)`
    : `Guardado no total: ${formatShortCurrency(goals.reduce((sum, goal) => sum + goal.saved_amount, 0))}`;

  return (
    <BudgetSection
      title="Metas de economia"
      hint={
        !isLoading && goals.length > 1
          ? summary
          : "Dinheiro guardado, fora do seu saldo"
      }
      right={
        <TouchableOpacity onPress={onOpenCreate} hitSlop={12} accessibilityRole="button" accessibilityLabel="Nova meta de economia">
          <Text style={styles.link}>+ Nova</Text>
        </TouchableOpacity>
      }
    >
      {showPlaceholder ? (
        <View style={styles.wide}>
          <SkeletonRows count={2} />
        </View>
      ) : goals.length === 0 ? (
        <View style={styles.wide}>
          <EmptyState
            compact
            icon="trophy-outline"
            title="Nenhuma meta de economia"
            message="Junte até um valor, ou só vá guardando para viagem, casa…"
            actionLabel="Criar meta"
            onAction={onOpenCreate}
          />
        </View>
      ) : (
        <View style={styles.grid}>
          {goals.map((goal) => (
            <GoalTile key={goal.id} goal={goal} today={today} onEdit={() => onEdit(goal)} onDeposit={() => onOpenDeposit(goal)} />
          ))}
        </View>
      )}
    </BudgetSection>
  );
}

function GoalTile({ goal, today, onEdit, onDeposit }: { goal: SavingsGoalRow; today?: Date; onEdit: () => void; onDeposit: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const percent = savingsProgress(goal.saved_amount, goal.target_amount);
  const isDone = hasTarget(goal) && goal.saved_amount >= goal.target_amount;
  const expected = isDone ? null : expectedSavingsPercent(goal, today);
  const outlook = shortOutlook(savingsOutlook(goal, today));
  const isOverdue = !isDone && goal.deadline !== null && monthsUntilDeadline(goal.deadline, today).isOverdue;
  const monthly = monthlyDepositNeeded(goal.saved_amount, goal.target_amount, goal.deadline, today);
  const isLastMonth = !isDone && goal.deadline !== null && isDeadlineThisMonth(goal.deadline, today);
  const missing = goal.target_amount - goal.saved_amount;

  return (
    <View style={styles.tile}>
      <TouchableOpacity
        style={styles.info}
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={`Editar meta ${goal.name}`}
        accessibilityValue={{
          text: hasTarget(goal)
            ? `${formatShortCurrency(goal.saved_amount)} de ${formatShortCurrency(goal.target_amount)}`
            : `${formatShortCurrency(goal.saved_amount)}, sem meta`,
        }}
      >
        <Text style={styles.name} numberOfLines={1}>
          {goal.name}
        </Text>
        <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {formatShortCurrency(goal.saved_amount)}
        </Text>
        {hasTarget(goal) ? (
          <>
            <View style={styles.bar}>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${percent}%`, backgroundColor: isDone ? colors.income : colors.accent }]} />
              </View>
              {expected !== null ? (
                <View
                  accessibilityLabel={`Esperado até hoje para chegar no prazo: ${Math.round(expected)}%`}
                  style={[styles.mark, { left: `${expected}%` }]}
                />
              ) : null}
            </View>
            <Text style={[styles.detail, isDone && { color: colors.income }]}>
              {isDone ? "Meta alcançada" : `${Math.floor(percent)}% de ${formatShortCurrency(goal.target_amount)}`}
            </Text>
          </>
        ) : (
          <Text style={styles.detail}>Sem meta, só guardando</Text>
        )}
        {goal.deadline && !isDone ? (
          <Text style={[styles.detail, isOverdue && { color: colors.expense }]}>
            {isOverdue
              ? `Venceu em ${goal.deadline}`
              : isLastMonth
                ? `${missing < 2 ? "Falta" : "Faltam"} ${formatShortCurrency(missing)} até ${goal.deadline.slice(0, 5)}`
                : `Até ${goal.deadline}`}
          </Text>
        ) : null}
        {!isDone && !isOverdue && !isLastMonth && monthly !== null ? (
          <Text style={styles.detail}>{`Guarde ${formatShortCurrency(Math.ceil(monthly))} por mês`}</Text>
        ) : null}
        {outlook ? (
          <Text style={[styles.detail, { color: outlook.tone === "good" ? colors.income : outlook.tone === "bad" ? colors.expense : colors.textMuted }]}>
            {outlook.text}
          </Text>
        ) : null}
      </TouchableOpacity>
      <AppButton size="sm" label="Guardar" onPress={onDeposit} accessibilityLabel={`Guardar ou retirar em ${goal.name}`} />
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => {
  const card = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border } as const;
  return {
    link: { color: colors.accent, fontSize: 14, fontWeight: "600" },
    wide: { ...card, borderRadius: 20, padding: 16 },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    // Dois por linha; o que sobra sozinho (ou com letra grande) ocupa a linha toda.
    tile: { ...card, borderRadius: 18, padding: 14, gap: 12, flexGrow: 1, flexBasis: "46%" },
    info: { flexGrow: 1, gap: 6 },
    name: { color: colors.textSecondary, fontSize: 13 },
    value: { color: colors.textPrimary, fontSize: 19, fontWeight: "800" },
    bar: { justifyContent: "center", height: 14 },
    track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden" },
    fill: { height: "100%", borderRadius: 3 },
    mark: { position: "absolute", width: 2, height: 14, marginLeft: -1, borderRadius: 1, backgroundColor: colors.textPrimary },
    detail: { color: colors.textSecondary, fontSize: 12 },
  };
});
