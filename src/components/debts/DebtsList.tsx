import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { TouchableOpacity, View } from "react-native";

import { useLoadingPlaceholder } from "../../hooks/useLoadingPlaceholder";
import { makeStyles, Text, useTheme } from "../../theme";
import type { DebtRow } from "../../types";
import { formatShortCurrency } from "../../utils/currency";
import { parseDateString } from "../../utils/dates";
import { sortDebts, summarizeSide } from "../../utils/debts";
import { ConfirmModal } from "../common/ConfirmModal";
import { EmptyState } from "../common/EmptyState";
import { SkeletonRows } from "../common/Skeleton";
import { DebtCard, type DebtCardActions, type DebtPanel } from "./DebtCard";

type Side = "all" | "lent" | "borrowed";
const SIDES: { key: Side; label: string }[] = [
  { key: "all", label: "Todas" },
  { key: "lent", label: "Me devem" },
  { key: "borrowed", label: "Eu devo" },
];

interface DebtsListProps extends DebtCardActions {
  pendingDebts: DebtRow[];
  settledDebts: DebtRow[];
  totalToReceive: number;
  totalToPay: number;
  isLoading: boolean;
  onOpenAddDebt: () => void;
  onDeleteDebt: (id: number) => void;
  today: string;
}

/** A tela Dívidas: quanto te devem, quanto você deve e um cartão por dívida, com as atrasadas primeiro. */
export function DebtsList({
  pendingDebts,
  settledDebts,
  totalToReceive,
  totalToPay,
  isLoading,
  onOpenAddDebt,
  onDeleteDebt,
  today: todayText,
  ...actions
}: DebtsListProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const showPlaceholder = useLoadingPlaceholder(isLoading, pendingDebts.length > 0);
  const [side, setSide] = useState<Side>("all");
  const [open, setOpen] = useState<{ id: number; panel: DebtPanel } | null>(null);
  const [showSettled, setShowSettled] = useState(false);
  const [debtToDelete, setDebtToDelete] = useState<DebtRow | null>(null);

  const today = parseDateString(todayText);
  const shown = sortDebts(side === "all" ? pendingDebts : pendingDebts.filter((debt) => debt.type === side), today);

  return (
    <View style={styles.list}>
      <View style={styles.totals}>
        <Total label="Me devem" value={totalToReceive} color={colors.income} side={summarizeSide(pendingDebts, "lent", today)} />
        <Total label="Eu devo" value={totalToPay} color={colors.expense} side={summarizeSide(pendingDebts, "borrowed", today)} />
      </View>

      {showPlaceholder ? (
        <SkeletonRows count={3} />
      ) : pendingDebts.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            compact
            icon="people-outline"
            title="Nenhuma dívida pendente"
            message="Anote o que você emprestou ou pegou emprestado para não esquecer."
            actionLabel="Adicionar dívida"
            onAction={onOpenAddDebt}
          />
        </View>
      ) : (
        <>
          <View style={styles.sides}>
            {SIDES.map(({ key, label }) => (
              <TouchableOpacity
                key={key}
                style={[styles.side, side === key && styles.sideSelected]}
                onPress={() => {
                  setSide(key);
                  setOpen(null);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: side === key }}
                accessibilityLabel={label}
              >
                <Text style={[styles.sideText, side === key && styles.sideTextSelected]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {shown.map((debt) => (
            <DebtCard
              key={debt.id}
              debt={debt}
              today={today}
              panel={open?.id === debt.id ? open.panel : null}
              onOpenPanel={(panel) => setOpen(panel ? { id: debt.id, panel } : null)}
              onDelete={() => setDebtToDelete(debt)}
              {...actions}
            />
          ))}
          {shown.length === 0 ? <Text style={styles.nothing}>Nada pendente aqui.</Text> : null}
        </>
      )}

      {settledDebts.length > 0 ? (
        <TouchableOpacity
          style={styles.link}
          onPress={() => setShowSettled(!showSettled)}
          accessibilityRole="button"
          accessibilityState={{ expanded: showSettled }}
        >
          <Text style={styles.linkText}>{showSettled ? "Esconder quitadas" : `Ver quitadas (${settledDebts.length})`}</Text>
        </TouchableOpacity>
      ) : null}
      {showSettled
        ? settledDebts.map((debt) => (
            <View key={debt.id} style={styles.settled}>
              <Ionicons name="checkmark-circle-outline" size={22} color={colors.textMuted} />
              <View style={styles.settledTexts}>
                <Text style={styles.settledName} numberOfLines={1}>
                  {debt.person}
                </Text>
                <Text style={styles.settledDetail}>{`${debt.type === "lent" ? "Recebida" : "Paga"} em ${debt.settled_date}`}</Text>
              </View>
              <Text style={styles.settledAmount}>{formatShortCurrency(debt.amount)}</Text>
              <TouchableOpacity
                onPress={() => setDebtToDelete(debt)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={`Excluir dívida quitada de ${debt.person}`}
              >
                <Ionicons name="trash-outline" size={18} color={colors.expense} />
              </TouchableOpacity>
            </View>
          ))
        : null}

      <ConfirmModal
        visible={!!debtToDelete}
        title="Excluir registro"
        message={debtToDelete ? `Excluir o registro de ${debtToDelete.person}? Essa ação não pode ser desfeita.` : ""}
        confirmLabel="Excluir"
        destructive
        onCancel={() => setDebtToDelete(null)}
        onConfirm={() => {
          if (debtToDelete) onDeleteDebt(debtToDelete.id);
          setDebtToDelete(null);
        }}
      />
    </View>
  );
}

function Total({ label, value, color, side }: { label: string; value: number; color: string; side: { text: string; isLate: boolean } }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.total}>
      <Text style={styles.totalLabel}>{label}</Text>
      <Text style={[styles.totalValue, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {formatShortCurrency(value)}
      </Text>
      <Text style={[styles.totalDetail, side.isLate && { color: colors.expense }]} numberOfLines={1}>
        {side.text}
      </Text>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  list: { gap: 12 },
  totals: { flexDirection: "row", gap: 10 },
  total: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  totalLabel: { color: colors.textSecondary, fontSize: 12 },
  totalValue: { fontSize: 22, fontWeight: "800" },
  totalDetail: { color: colors.textMuted, fontSize: 11 },
  empty: { padding: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  sides: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  side: { flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 999 },
  sideSelected: { backgroundColor: colors.textPrimary },
  sideText: { color: colors.textSecondary, fontSize: 14, fontWeight: "700" },
  sideTextSelected: { color: colors.background },
  nothing: { color: colors.textMuted, fontSize: 14, textAlign: "center", paddingVertical: 16 },
  link: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  linkText: { color: colors.accent, fontSize: 13, fontWeight: "600" },
  settled: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  settledTexts: { flex: 1, minWidth: 0 },
  settledName: { color: colors.textSecondary, fontSize: 14, fontWeight: "600" },
  settledDetail: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  settledAmount: { color: colors.textMuted, fontSize: 14, fontWeight: "700" },
}));
