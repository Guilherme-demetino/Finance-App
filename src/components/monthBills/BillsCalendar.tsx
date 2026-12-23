import { TouchableOpacity, View } from "react-native";

import { makeStyles, Text, useTheme } from "../../theme";
import { formatCurrency } from "../../utils/currency";
import {
  billStatus,
  buildBillsCalendar,
  describeBill,
  describeDay,
  type CalendarDay,
  type MonthBill,
} from "../../utils/monthBills";
import { AppButton } from "../common/AppButton";
import { billStatusColors } from "./billColors";

const WEEKDAY_INITIALS = ["D", "S", "T", "Q", "Q", "S", "S"];
// Cabem três na largura de um dia; as pendentes vêm primeiro para não sumirem.
const MAX_DOTS = 3;

interface BillsCalendarProps {
  bills: MonthBill[];
  monthNumber: string;
  year: string;
  today: Date;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  onToggle: (bill: MonthBill) => void;
}

function DayCell({ cell, selected, label, onPress }: { cell: CalendarDay; selected: boolean; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const count = cell.bills.length;
  const pending = cell.bills.filter((bill) => !bill.paid).length;
  const dots = [...cell.bills].sort((a, b) => Number(a.paid) - Number(b.paid)).slice(0, MAX_DOTS);
  const details = count === 0 ? "" : `, ${count} ${count === 1 ? "conta" : "contas"}, ${pending} ${pending === 1 ? "pendente" : "pendentes"}`;
  return (
    <TouchableOpacity
      style={[
        styles.day,
        cell.hasLate && { backgroundColor: `${colors.expense}1F` },
        cell.isToday && { borderColor: colors.categoryAmber },
        selected && { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label}${details}`}
    >
      <Text
        style={[
          styles.dayNumber,
          cell.isPast && { color: colors.textMuted },
          (cell.isToday || selected) && styles.dayStrong,
          selected && { color: colors.background },
        ]}
      >
        {cell.day}
      </Text>
      <View style={styles.dots}>
        {dots.map((bill) => {
          const color = bill.type === "income" ? colors.income : colors.expense;
          return <View key={bill.id} style={[styles.dot, { borderColor: color }, bill.paid && { backgroundColor: color }]} />;
        })}
      </View>
    </TouchableOpacity>
  );
}

function DayBill({ bill, today, onToggle }: { bill: MonthBill; today: Date; onToggle: (bill: MonthBill) => void }) {
  const theme = useTheme();
  const { colors } = theme;
  const styles = useStyles();
  const isIncome = bill.type === "income";
  const action = bill.paid ? "Desfazer" : isIncome ? "Recebi" : "Paguei";
  return (
    <View style={styles.bill}>
      <View style={styles.billTexts}>
        <Text style={styles.billName} numberOfLines={1}>
          {bill.name}
        </Text>
        <Text style={[styles.billStatus, { color: billStatusColors(theme, billStatus(bill, today)).text }]} numberOfLines={1}>
          {describeBill(bill, today)}
        </Text>
        <Text style={[styles.billAmount, isIncome && { color: colors.income }]}>
          {formatCurrency(bill.amount, { forceSign: isIncome ? "+" : "-" })}
        </Text>
      </View>
      <AppButton
        label={action}
        size="sm"
        variant={bill.paid ? "ghost" : "outline"}
        color={bill.paid ? undefined : colors.income}
        onPress={() => onToggle(bill)}
        accessibilityLabel={`${action}: ${bill.name}`}
      />
    </View>
  );
}

/** Grade do mês com pontinhos por dia; tocar num dia mostra as contas dele, com o botão para marcar. */
export function BillsCalendar({ bills, monthNumber, year, today, selectedDay, onSelectDay, onToggle }: BillsCalendarProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const weeks = buildBillsCalendar(bills, monthNumber, year, today);
  const dayBills = bills.filter((bill) => bill.day === selectedDay);
  const legend = [
    { label: "Receita", color: colors.income, filled: true },
    { label: "Despesa", color: colors.expense, filled: true },
    { label: "Vazado = pendente", color: colors.textMuted, filled: false },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.grid}>
        <View style={styles.week}>
          {WEEKDAY_INITIALS.map((initial, index) => (
            <Text key={index} style={styles.weekday}>
              {initial}
            </Text>
          ))}
        </View>
        {weeks.map((week, weekIndex) => (
          <View key={weekIndex} style={styles.week}>
            {week.map((cell, index) =>
              cell ? (
                <DayCell
                  key={index}
                  cell={cell}
                  selected={cell.day === selectedDay}
                  label={describeDay(cell.day, monthNumber, year, today)}
                  onPress={() => onSelectDay(cell.day)}
                />
              ) : (
                <View key={index} style={styles.blank} />
              ),
            )}
          </View>
        ))}
      </View>

      <View style={styles.legend}>
        {legend.map((item) => (
          <View key={item.label} style={styles.legendItem}>
            <View style={[styles.dot, { borderColor: item.color }, item.filled && { backgroundColor: item.color }]} />
            <Text style={styles.legendText}>{item.label}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.dayTitle}>{describeDay(selectedDay, monthNumber, year, today)}</Text>
      {dayBills.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Nada vence neste dia</Text>
        </View>
      ) : (
        dayBills.map((bill) => <DayBill key={bill.id} bill={bill} today={today} onToggle={onToggle} />)
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  container: { gap: 12 },
  grid: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    paddingHorizontal: 8,
    paddingVertical: 10,
    gap: 2,
  },
  week: { flexDirection: "row" },
  weekday: { flex: 1, textAlign: "center", color: colors.textMuted, fontSize: 11, fontWeight: "600", paddingBottom: 4 },
  blank: { flex: 1 },
  day: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  dayNumber: { color: colors.textPrimary, fontSize: 14, fontWeight: "500" },
  dayStrong: { fontWeight: "700" },
  dots: { flexDirection: "row", gap: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, borderWidth: 1.5 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 14, paddingHorizontal: 4 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendText: { color: colors.textSecondary, fontSize: 11 },
  dayTitle: { color: colors.textSecondary, fontSize: 13, fontWeight: "600" },
  empty: { borderWidth: 1, borderStyle: "dashed", borderColor: colors.borderSubtle, borderRadius: 14, padding: 16 },
  emptyText: { color: colors.textMuted, fontSize: 13, textAlign: "center" },
  bill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  billTexts: { flex: 1, gap: 2 },
  billName: { color: colors.textPrimary, fontSize: 15, fontWeight: "500" },
  billStatus: { fontSize: 12 },
  billAmount: { color: colors.textPrimary, fontSize: 14, fontWeight: "600" },
}));
