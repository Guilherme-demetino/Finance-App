import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState, type ComponentProps } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";

import { IconButton } from "../../components/common/AppButton";
import { EmptyState } from "../../components/common/EmptyState";
import { SkeletonCard } from "../../components/common/Skeleton";
import { BillsCalendar } from "../../components/monthBills/BillsCalendar";
import { BillsList } from "../../components/monthBills/BillsList";
import { BillsSummary } from "../../components/monthBills/BillsSummary";
import { usePeriod, YEARS_LIST } from "../../context/PeriodContext";
import { useTransactionActions } from "../../context/TransactionFormContext";
import { useTransactionsData } from "../../context/TransactionsContext";
import { useLoadingPlaceholder } from "../../hooks/useLoadingPlaceholder";
import { DASHBOARD_BOTTOM_SPACE } from "../../styles/dashboardStyles";
import { makeStyles, Text, useTheme } from "../../theme";
import { getMonthNumber } from "../../utils/dates";
import { filterBills, shiftMonth, summarizeBills, toMonthBills, type BillFilter, type MonthBill } from "../../utils/monthBills";

// Fora do componente: o lint do React Compiler não aceita `new Date()` direto na renderização.
const now = () => new Date();

type ViewMode = "list" | "calendar";

const MODES: { key: ViewMode; label: string; icon: ComponentProps<typeof Ionicons>["name"] }[] = [
  { key: "list", label: "Lista", icon: "list-outline" },
  { key: "calendar", label: "Calendário", icon: "calendar-outline" },
];

const FILTERS: { key: BillFilter; label: string }[] = [
  { key: "all", label: "Todas" },
  { key: "pending", label: "Pendentes" },
  { key: "done", label: "Concluídas" },
];

/** Contas do mês: o que entra e o que vence em cada dia, para marcar o que já foi recebido ou pago. */
export default function MonthBillsScreen() {
  const router = useRouter();
  const styles = useStyles();
  const { colors } = useTheme();
  const { selectedMonth, setSelectedMonth, selectedYear, setSelectedYear } = usePeriod();
  const { transactions, formattedTransactions, isLoadingTransactions, handleMarkPaid } = useTransactionsData();
  const { handleOpenEditTransaction, openNewTransactionModal } = useTransactionActions();
  const showPlaceholder = useLoadingPlaceholder(isLoadingTransactions, transactions.length > 0);

  const [mode, setMode] = useState<ViewMode>("list");
  const [filter, setFilter] = useState<BillFilter>("all");
  // O dia tocado vale só para o mês em que foi tocado.
  const [picked, setPicked] = useState<{ period: string; day: number } | null>(null);

  const today = now();
  const monthNumber = getMonthNumber(selectedMonth);
  const period = `${monthNumber}/${selectedYear}`;
  const isCurrentMonth = Number(monthNumber) === today.getMonth() + 1 && Number(selectedYear) === today.getFullYear();

  const bills = toMonthBills(transactions, today);
  const visible = filterBills(bills, filter);
  const selectedDay = picked?.period === period ? picked.day : isCurrentMonth ? today.getDate() : (bills[0]?.day ?? 1);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/dashboard");
  };

  const goToMonth = (target: { month: string; year: string } | null) => {
    if (!target) return;
    setSelectedMonth(target.month);
    setSelectedYear(target.year);
  };

  const toggle = (bill: MonthBill) => handleMarkPaid(bill.id, !bill.paid);
  const edit = (bill: MonthBill) => {
    const item = formattedTransactions.find((transaction) => transaction.id === String(bill.id));
    if (item) handleOpenEditTransaction(item);
  };

  const renderList = () => {
    if (bills.length === 0) {
      return (
        <EmptyState
          icon="calendar-outline"
          title="Nenhuma conta neste mês"
          message="Lance uma despesa ou receita com o dia em que ela vence ou entra."
          actionLabel="Nova transação"
          onAction={openNewTransactionModal}
        />
      );
    }
    if (visible.length === 0) {
      return (
        <EmptyState
          icon={filter === "pending" ? "checkmark-done-outline" : "ellipse-outline"}
          title={filter === "pending" ? "Nada pendente" : "Nada concluído ainda"}
          message={
            filter === "pending"
              ? "Tudo deste mês já foi pago e recebido."
              : "Toque na bolinha de uma conta para marcar como paga ou recebida."
          }
        />
      );
    }
    return <BillsList bills={visible} today={today} onToggle={toggle} onEdit={edit} />;
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <TouchableOpacity onPress={goBack} style={styles.back} accessibilityRole="button" accessibilityLabel="Voltar">
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title} accessibilityRole="header">
          Contas do mês
        </Text>
      </View>

      <View style={styles.monthRow}>
        <IconButton
          icon="chevron-back"
          accessibilityLabel="Mês anterior"
          onPress={() => goToMonth(shiftMonth(selectedMonth, selectedYear, -1, YEARS_LIST))}
        />
        <Text style={styles.month}>
          {selectedMonth} {selectedYear}
        </Text>
        <IconButton
          icon="chevron-forward"
          accessibilityLabel="Próximo mês"
          onPress={() => goToMonth(shiftMonth(selectedMonth, selectedYear, 1, YEARS_LIST))}
        />
      </View>

      {showPlaceholder ? (
        <SkeletonCard rows={5} />
      ) : (
        <>
          <BillsSummary summary={summarizeBills(bills, today)} />

          <View style={styles.modes} accessibilityRole="tablist">
            {MODES.map(({ key, label, icon }) => {
              const active = mode === key;
              const color = active ? colors.textPrimary : colors.textMuted;
              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => setMode(key)}
                  style={[styles.mode, active && styles.modeActive]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Ionicons name={icon} size={17} color={color} />
                  <Text style={[styles.modeText, { color }]}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {mode === "list" ? (
            <>
              <View style={styles.filters}>
                {FILTERS.map(({ key, label }) => {
                  const active = filter === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      onPress={() => setFilter(key)}
                      style={[styles.filter, active && styles.filterActive]}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {renderList()}
            </>
          ) : (
            <BillsCalendar
              bills={bills}
              monthNumber={monthNumber}
              year={selectedYear}
              today={today}
              selectedDay={selectedDay}
              onSelectDay={(day) => setPicked({ period, day })}
              onToggle={toggle}
            />
          )}
        </>
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  content: { padding: 16, paddingBottom: DASHBOARD_BOTTOM_SPACE, gap: 14 },
  header: { flexDirection: "row", alignItems: "center" },
  back: { padding: 8, marginRight: 4 },
  title: { flex: 1, color: colors.textPrimary, fontSize: 20, fontWeight: "700" },
  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  month: { color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
  modes: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 4,
  },
  mode: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  modeActive: { backgroundColor: colors.surfaceAlt },
  modeText: { fontSize: 14, fontWeight: "600" },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  filter: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  filterText: { color: colors.textSecondary, fontSize: 13, fontWeight: "500" },
  filterTextActive: { color: colors.background },
}));
