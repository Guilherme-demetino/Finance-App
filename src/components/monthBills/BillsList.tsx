import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity, View } from "react-native";

import { makeStyles, Text, useTheme } from "../../theme";
import { formatCurrency } from "../../utils/currency";
import { billStatus, describeBill, groupBillsByDay, type MonthBill } from "../../utils/monthBills";
import { billStatusColors, todayTextColor } from "./billColors";

interface BillActions {
  today: Date;
  onToggle: (bill: MonthBill) => void;
  onEdit: (bill: MonthBill) => void;
}

function BillRow({ bill, isFirst, today, onToggle, onEdit }: BillActions & { bill: MonthBill; isFirst: boolean }) {
  const theme = useTheme();
  const { colors } = theme;
  const styles = useStyles();
  const isIncome = bill.type === "income";
  const statusColors = billStatusColors(theme, billStatus(bill, today));
  const status = describeBill(bill, today);
  const amount = formatCurrency(bill.amount, { forceSign: isIncome ? "+" : "-" });

  return (
    <View style={[styles.row, !isFirst && styles.rowDivider]}>
      <TouchableOpacity
        style={styles.checkArea}
        onPress={() => onToggle(bill)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: bill.paid }}
        accessibilityLabel={
          bill.paid ? `Desmarcar ${bill.name}` : `Marcar como ${isIncome ? "recebido" : "pago"}: ${bill.name}`
        }
      >
        <View style={[styles.check, { borderColor: statusColors.ring }, bill.paid && { backgroundColor: colors.income }]}>
          {bill.paid ? <Ionicons name="checkmark" size={16} color={colors.textOnColor} /> : null}
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.info}
        onPress={() => onEdit(bill)}
        accessibilityRole="button"
        accessibilityLabel={`Editar ${bill.name}, ${amount}, ${status}`}
      >
        <View style={styles.texts}>
          <Text style={[styles.name, bill.paid && { color: colors.textMuted }]} numberOfLines={1}>
            {bill.name}
          </Text>
          <Text style={[styles.status, { color: statusColors.text }]} numberOfLines={1}>
            {status}
          </Text>
        </View>
        <Text style={[styles.amount, isIncome && { color: colors.income }, bill.paid && styles.amountDone]}>{amount}</Text>
      </TouchableOpacity>
    </View>
  );
}

/** Contas agrupadas por dia: a bolinha marca como paga/recebida e o resto da linha abre a edição. */
export function BillsList({ bills, ...actions }: BillActions & { bills: MonthBill[] }) {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.groups}>
      {groupBillsByDay(bills, actions.today).map((group) => (
        <View key={group.date} style={styles.group}>
          <Text style={[styles.groupLabel, group.isToday && { color: todayTextColor(theme) }]}>{group.label}</Text>
          <View style={styles.card}>
            {group.bills.map((bill, index) => (
              <BillRow key={bill.id} bill={bill} isFirst={index === 0} {...actions} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  groups: { gap: 14 },
  group: { gap: 6 },
  groupLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "600" },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "center" },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  // 26 px de bolinha com folga em volta: alvo de toque maior que 44 px.
  checkArea: { paddingVertical: 15, paddingLeft: 14, paddingRight: 12 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  info: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingRight: 14 },
  texts: { flex: 1, gap: 2 },
  name: { color: colors.textPrimary, fontSize: 15, fontWeight: "500" },
  status: { fontSize: 12 },
  amount: { color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
  amountDone: { opacity: 0.6 },
}));
