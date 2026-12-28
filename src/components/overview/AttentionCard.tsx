import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState, type ComponentProps, type ReactNode } from "react";
import { TouchableOpacity, View } from "react-native";

import { useAlert } from "../../context/AlertContext";
import { useTransactionsData } from "../../context/TransactionsContext";
import { makeStyles, Text, useTheme } from "../../theme";
import { ATTENTION_LIMIT, buildAttention } from "../../utils/attention";
import type { AppAlert } from "../../utils/budget/alerts";
import { formatCurrency } from "../../utils/currency";
import { billStatus, describeBill, summarizeBills, toMonthBills, type MonthBill } from "../../utils/monthBills";
import { AppButton } from "../common/AppButton";
import { billStatusColors, todayTextColor } from "../monthBills/billColors";

type IconName = ComponentProps<typeof Ionicons>["name"];

const SCREENS: Record<AppAlert["screen"], { name: string; icon: IconName }> = {
  budget: { name: "Orçamento", icon: "wallet-outline" },
  debts: { name: "Dívidas", icon: "people-outline" },
  cards: { name: "Cartões", icon: "card-outline" },
};

// Fora do componente: o lint do React Compiler não aceita `new Date()` direto na renderização.
const now = () => new Date();

function Row({
  isFirst,
  icon,
  color,
  textColor,
  title,
  detail,
  children,
}: {
  isFirst: boolean;
  icon: IconName;
  color: string;
  textColor: string;
  title: string;
  detail: string;
  children: ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.row, !isFirst && styles.divider]}>
      <View style={[styles.iconTile, { backgroundColor: `${color}1F` }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.name} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.detail, { color: textColor }]} numberOfLines={2}>
          {detail}
        </Text>
      </View>
      {children}
    </View>
  );
}

/**
 * O que pede uma ação agora, num cartão só: contas atrasadas ou de hoje, marcadas ali mesmo, e os avisos de
 * orçamento, dívidas e faturas, que abrem a aba deles. No rodapé, o resumo das Contas do mês.
 */
export function AttentionCard({ alerts }: { alerts: AppAlert[] }) {
  const router = useRouter();
  const theme = useTheme();
  const { colors } = theme;
  const styles = useStyles();
  const { showToast } = useAlert();
  const { transactions, unpaidTransactions, handleMarkPaid } = useTransactionsData();
  const [isExpanded, setIsExpanded] = useState(false);

  const today = now();
  const items = buildAttention(unpaidTransactions, alerts, today);
  const shown = isExpanded ? items : items.slice(0, ATTENTION_LIMIT);
  const hiddenCount = items.length - ATTENTION_LIMIT;

  const bills = toMonthBills(transactions, today);
  const { toPay, toReceive, pendingCount } = summarizeBills(bills, today);
  const billsSummary =
    bills.length === 0
      ? "Marque o que já pagou e o que já recebeu"
      : pendingCount === 0
        ? "Tudo pago e recebido neste mês"
        : `Falta pagar ${formatCurrency(toPay)} · Falta entrar ${formatCurrency(toReceive)}`;

  const complete = async (bill: MonthBill) => {
    if (!(await handleMarkPaid(bill.id, true))) return;
    showToast(`“${bill.name}” marcada como ${bill.type === "income" ? "recebida" : "paga"}`, () => {
      void handleMarkPaid(bill.id, false);
    });
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Precisa de atenção</Text>
        {items.length > 0 ? (
          <Text style={styles.count}>{items.length === 1 ? "1 item" : `${items.length} itens`}</Text>
        ) : null}
      </View>

      {items.length === 0 ? <Text style={styles.allDone}>Tudo em dia por aqui.</Text> : null}

      {shown.map((item, index) => {
        if (item.kind === "bill") {
          const { bill } = item;
          const status = billStatus(bill, today);
          const statusColors = billStatusColors(theme, status);
          const action = bill.type === "income" ? "Recebi" : "Paguei";
          return (
            <Row
              key={item.id}
              isFirst={index === 0}
              icon={status === "late" ? "alert-circle-outline" : "time-outline"}
              color={statusColors.ring}
              textColor={statusColors.text}
              title={bill.name}
              detail={`${describeBill(bill, today)} · ${formatCurrency(bill.amount)}`}
            >
              <AppButton
                size="sm"
                label={action}
                color={colors.textOnColor}
                style={styles.done}
                onPress={() => complete(bill)}
                accessibilityLabel={`${action}: ${bill.name}`}
              />
            </Row>
          );
        }
        const { alert } = item;
        const screen = SCREENS[alert.screen];
        return (
          <Row
            key={item.id}
            isFirst={index === 0}
            icon={screen.icon}
            color={item.urgent ? colors.expense : colors.categoryAmber}
            textColor={item.urgent ? colors.expense : todayTextColor(theme)}
            title={alert.title}
            detail={alert.detail}
          >
            <AppButton
              size="sm"
              label="Ver"
              onPress={() => router.navigate(`/dashboard/${alert.screen}`)}
              accessibilityLabel={`${alert.title}. ${alert.detail}. Abrir ${screen.name}`}
            />
          </Row>
        );
      })}

      {hiddenCount > 0 ? (
        <TouchableOpacity
          style={[styles.link, styles.divider]}
          onPress={() => setIsExpanded(!isExpanded)}
          accessibilityRole="button"
          accessibilityState={{ expanded: isExpanded }}
        >
          <Text style={styles.linkText}>{isExpanded ? "Ver menos" : `Ver mais ${hiddenCount}`}</Text>
          <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={16} color={colors.accent} />
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity
        style={[styles.link, styles.divider]}
        onPress={() => router.push("/dashboard/bills")}
        accessibilityRole="button"
        accessibilityLabel={`Contas do mês. ${billsSummary}`}
      >
        <View style={styles.texts}>
          <Text style={styles.linkText}>Contas do mês</Text>
          <Text style={styles.billsSummary}>{billsSummary}</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </TouchableOpacity>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: "700", flexShrink: 1 },
  count: { color: colors.textMuted, fontSize: 12 },
  allDone: { color: colors.income, fontSize: 14, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 16 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  iconTile: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  texts: { flex: 1, gap: 2 },
  name: { color: colors.textPrimary, fontSize: 14, fontWeight: "600" },
  detail: { fontSize: 12, lineHeight: 17 },
  done: { backgroundColor: colors.income, borderColor: colors.income },
  link: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  linkText: { color: colors.accent, fontSize: 13, fontWeight: "600" },
  billsSummary: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
}));
