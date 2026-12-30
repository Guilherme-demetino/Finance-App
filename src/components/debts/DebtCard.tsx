import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { TouchableOpacity, View } from "react-native";

import { DEFAULT_ACCOUNT_NAME } from "../../database/accounts";
import { useAccounts } from "../../hooks/useAccounts";
import { makeStyles, Text, useTheme } from "../../theme";
import type { DebtRow } from "../../types";
import { formatShortCurrency } from "../../utils/currency";
import { debtDue, debtInstallments, debtRemaining, debtStatus, personInitials } from "../../utils/debts";
import { AppButton, IconButton } from "../common/AppButton";
import { AccountPicker } from "../forms/AccountPicker";
import { Pill } from "../forms/Pill";

/** O que está aberto dentro do cartão: a escolha do valor pago ou as opções do "⋯". */
export type DebtPanel = "pay" | "menu";

export interface DebtCardActions {
  /** Conta em que o pagamento começa marcado. */
  resolveAccount: () => Promise<string>;
  onPay: (debt: DebtRow, account: string, amount: number) => void;
  /** "Outro valor": abre o teclado grande com a conta escolhida. */
  onTypeAmount: (debt: DebtRow, account: string) => void;
  onRemind: (debt: DebtRow) => void;
  onEdit: (debt: DebtRow) => void;
}

interface DebtCardProps extends DebtCardActions {
  debt: DebtRow;
  today: Date;
  panel: DebtPanel | null;
  onOpenPanel: (panel: DebtPanel | null) => void;
  onDelete: () => void;
}

/** Uma dívida pendente: quem deve a quem, quanto falta, o prazo e as ações, sem abrir janela. */
export function DebtCard({ debt, today, panel, onOpenPanel, onDelete, onRemind, onEdit, ...pay }: DebtCardProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { person, amount, description } = debt;
  const isLent = debt.type === "lent";
  const color = isLent ? colors.income : colors.expense;
  const status = debtStatus(debt, today);
  const paid = debt.paid_amount ?? 0;
  const installments = debtInstallments(debt);
  const paidInstallments = installments.filter(({ left }) => left === 0).length;

  return (
    <View style={[styles.card, status.isLate && { borderColor: colors.expense }]}>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: `${color}26` }]}>
          <Text style={[styles.initials, { color }]}>{personInitials(person)}</Text>
        </View>
        <View style={styles.texts}>
          <Text style={styles.title} numberOfLines={2}>
            {isLent ? `${person} te deve` : `Você deve a ${person}`}
          </Text>
          <Text style={[styles.detail, status.isLate && { color: colors.expense }]}>
            {description ? `${description} · ${status.text}` : status.text}
          </Text>
        </View>
        <Text style={[styles.amount, { color }]}>{formatShortCurrency(debtRemaining(debt))}</Text>
      </View>

      {paid > 0 ? (
        <View style={styles.progress}>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.min(100, (paid / amount) * 100)}%`, backgroundColor: color }]} />
          </View>
          <Text style={styles.detail}>
            {`${formatShortCurrency(paid)} de ${formatShortCurrency(amount)} ${isLent ? "recebidos" : "pagos"}`}
            {installments.length > 0 ? ` · ${paidInstallments} de ${installments.length} parcelas` : ""}
          </Text>
        </View>
      ) : null}

      {panel === "pay" ? (
        <PayPanel debt={debt} onClose={() => onOpenPanel(null)} {...pay} />
      ) : (
        <View style={styles.actions}>
          <AppButton
            size="sm"
            label={isLent ? "Recebi" : "Paguei"}
            accessibilityLabel={isLent ? `Recebi de ${person}` : `Paguei a ${person}`}
            color={colors.background}
            onPress={() => onOpenPanel("pay")}
            style={[styles.main, isLent ? styles.received : styles.paid]}
          />
          {isLent ? (
            <AppButton
              size="sm"
              icon="chatbubble-outline"
              label="Lembrar"
              accessibilityLabel={`Lembrar ${person}`}
              onPress={() => onRemind(debt)}
            />
          ) : null}
          <IconButton
            icon={panel === "menu" ? "close" : "ellipsis-horizontal"}
            accessibilityLabel={panel === "menu" ? "Fechar opções" : `Mais opções de ${person}`}
            onPress={() => onOpenPanel(panel === "menu" ? null : "menu")}
          />
        </View>
      )}

      {panel === "menu" ? (
        <View style={styles.menu}>
          <Pill label="Editar" icon="create-outline" accessibilityLabel={`Editar dívida de ${person}`} onPress={() => onEdit(debt)} />
          <Pill
            label="Excluir"
            icon="trash-outline"
            iconColor={colors.expense}
            accessibilityLabel={`Excluir dívida de ${person}`}
            onPress={onDelete}
          />
        </View>
      ) : null}
    </View>
  );
}

type PayPanelProps = Pick<DebtCardActions, "resolveAccount" | "onPay" | "onTypeAmount"> & { debt: DebtRow; onClose: () => void };

function PayPanel({ debt, resolveAccount, onPay, onTypeAmount, onClose }: PayPanelProps) {
  const styles = useStyles();
  const { options, refresh } = useAccounts();
  const [picked, setPicked] = useState<string | null>(null);
  const [suggested, setSuggested] = useState(DEFAULT_ACCOUNT_NAME);
  const [isPickingAccount, setIsPickingAccount] = useState(false);
  const account = picked ?? suggested;
  const isLent = debt.type === "lent";
  const all = debtRemaining(debt);
  const due = debtDue(debt);
  // Em parcelas, o comum é acertar a da vez; na última ela já é o "Tudo".
  const hasInstallment = due.label !== null && due.amount < all;
  const part = hasInstallment ? due.amount : Math.round((all / 2) * 100) / 100;
  const main = isLent ? "received" : "paid";

  useEffect(() => {
    let cancelled = false;
    void resolveAccount().then((name) => {
      if (!cancelled) setSuggested(name);
    });
    return () => {
      cancelled = true;
    };
    // Só ao abrir: a sugestão não muda com o painel aberto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pay = (amount: number) => {
    onClose();
    onPay(debt, account, amount);
  };

  return (
    <View style={styles.pay}>
      <View style={styles.payHeader}>
        <Text style={styles.question}>{isLent ? `Quanto ${debt.person} te pagou?` : `Quanto você pagou a ${debt.person}?`}</Text>
        <TouchableOpacity onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Fechar pagamento">
          <Ionicons name="close" size={18} color={styles.closeIcon.color} />
        </TouchableOpacity>
      </View>
      <View style={styles.choices}>
        <Choice label="Tudo" value={formatShortCurrency(all)} isMain={hasInstallment ? undefined : main} onPress={() => pay(all)} />
        <Choice
          label={hasInstallment ? "Parcela" : "Metade"}
          value={formatShortCurrency(part)}
          isMain={hasInstallment ? main : undefined}
          onPress={() => pay(part)}
        />
        <Choice
          label="Outro"
          value="valor"
          onPress={() => {
            onClose();
            onTypeAmount(debt, account);
          }}
        />
      </View>
      {isPickingAccount ? (
        <AccountPicker
          label="Em qual conta?"
          options={options}
          selected={account}
          onSelect={(name) => {
            setPicked(name);
            setIsPickingAccount(false);
          }}
          onCreated={refresh}
        />
      ) : (
        <TouchableOpacity
          style={styles.account}
          onPress={() => setIsPickingAccount(true)}
          accessibilityRole="button"
          accessibilityLabel={`Trocar a conta, ${account}`}
        >
          <Text style={styles.detail}>
            {isLent ? "Entra em " : "Sai de "}
            <Text style={styles.accountName}>{account}</Text>
            {" · trocar"}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function Choice({ label, value, isMain, onPress }: { label: string; value: string; isMain?: "received" | "paid"; onPress: () => void }) {
  const styles = useStyles();
  return (
    <TouchableOpacity
      style={[styles.choice, isMain ? styles[isMain] : null]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${value}`}
    >
      <Text style={[styles.choiceLabel, isMain && styles.onMain]}>{label}</Text>
      <Text style={[styles.choiceValue, isMain && styles.onMain]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </TouchableOpacity>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 14,
    gap: 12,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  initials: { fontSize: 15, fontWeight: "800" },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: "700" },
  detail: { color: colors.textSecondary, fontSize: 12 },
  amount: { fontSize: 16, fontWeight: "800" },
  progress: { gap: 4 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 3 },
  actions: { flexDirection: "row", gap: 8 },
  main: { flex: 1 },
  received: { backgroundColor: colors.income, borderColor: colors.income },
  paid: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  menu: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pay: {
    gap: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  payHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  question: { flex: 1, color: colors.textSecondary, fontSize: 13 },
  closeIcon: { color: colors.textMuted },
  choices: { flexDirection: "row", gap: 6 },
  choice: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  choiceLabel: { color: colors.textPrimary, fontSize: 12, fontWeight: "600" },
  choiceValue: { color: colors.textPrimary, fontSize: 13, fontWeight: "700" },
  onMain: { color: colors.background },
  account: { minHeight: 32, justifyContent: "center" },
  accountName: { color: colors.textPrimary, fontSize: 12, fontWeight: "700" },
}));
