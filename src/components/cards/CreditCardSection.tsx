import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity, View } from "react-native";

import type { CardView } from "../../hooks/useCreditCards";
import { makeStyles, Text, useTheme } from "../../theme";
import type { CardPurchaseRow, CreditCardRow } from "../../types";
import type { CardConfirmation } from "../../utils/cardConfirmations";
import type { Invoice } from "../../utils/creditCards";
import { formatCurrency } from "../../utils/currency";
import { InvoiceSection } from "./InvoiceSection";

interface CreditCardSectionProps {
  view: CardView;
  /** As faturas que aparecem (as pagas só com "Mostrar faturas pagas"). */
  invoices: Invoice[];
  /** Chave da fatura aberta na tela inteira ("cartão-ref"), ou null. */
  expanded: string | null;
  onToggleInvoice: (key: string) => void;
  onEditCard: (card: CreditCardRow) => void;
  onOpenPurchase: (card: CreditCardRow, purchase: CardPurchaseRow | null) => void;
  onImport: (card: CreditCardRow) => void;
  onConfirm: (confirmation: CardConfirmation) => void;
}

/** Um cartão de crédito: nome e dias, limite usado, "Nova compra", importar fatura e as faturas dele. */
export function CreditCardSection({
  view,
  invoices,
  expanded,
  onToggleInvoice,
  onEditCard,
  onOpenPurchase,
  onImport,
  onConfirm,
}: CreditCardSectionProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { card, usage } = view;

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderText}>
          <Text style={styles.cardTitle}>{card.name}</Text>
          <Text style={styles.hint}>
            Fecha dia {card.closing_day} · vence dia {card.due_day}
          </Text>
        </View>
        <TouchableOpacity onPress={() => onEditCard(card)} style={styles.iconButton} accessibilityRole="button" accessibilityLabel={`Editar cartão ${card.name}`}>
          <Ionicons name="pencil-outline" size={18} color={colors.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onConfirm({ kind: "delete-card", card })}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel={`Excluir cartão ${card.name}`}
        >
          <Ionicons name="trash-outline" size={18} color={colors.expense} />
        </TouchableOpacity>
      </View>

      <View style={styles.usageRow}>
        <Text style={styles.usageText}>Usado {formatCurrency(usage.used)}</Text>
        {card.credit_limit !== null ? (
          <Text style={styles.usageText}>
            {usage.available !== null && usage.available < 0
              ? `Passou ${formatCurrency(-usage.available)} do limite`
              : `Disponível ${formatCurrency(usage.available ?? 0)}`}
          </Text>
        ) : null}
      </View>
      {usage.ratio !== null ? (
        <View style={styles.barTrack} accessibilityLabel={`${Math.round(usage.ratio * 100)}% do limite usado`}>
          <View
            style={[
              styles.barFill,
              { width: `${Math.round(usage.ratio * 100)}%`, backgroundColor: usage.ratio >= 1 ? colors.expense : colors.accent },
            ]}
          />
        </View>
      ) : (
        <Text style={styles.hint}>Sem limite definido.</Text>
      )}

      <TouchableOpacity
        onPress={() => onOpenPurchase(card, null)}
        style={styles.primaryButton}
        accessibilityRole="button"
        accessibilityLabel={`Nova compra no ${card.name}`}
      >
        <Text style={styles.primaryText}>Nova compra</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => onImport(card)}
        style={styles.secondaryButton}
        accessibilityRole="button"
        accessibilityLabel={`Importar fatura do ${card.name}`}
      >
        <Text style={styles.secondaryText}>Importar fatura (PDF ou CSV)</Text>
      </TouchableOpacity>

      {invoices.map((invoice) => {
        const key = `${card.id}-${invoice.ref}`;
        return (
          <InvoiceSection
            key={key}
            cardName={card.name}
            invoice={invoice}
            expanded={expanded === key}
            onToggle={() => onToggleInvoice(key)}
            onPay={() => onConfirm({ kind: "pay", card, invoice })}
            onUndoPayment={() => onConfirm({ kind: "undo", card, invoice })}
            onEditPurchase={(purchase) => onOpenPurchase(card, purchase)}
            onDeletePurchase={(purchase) => onConfirm({ kind: "delete-purchase", card, purchase })}
            onDeleteInvoice={() => onConfirm({ kind: "delete-invoice", card, invoice })}
          />
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: { flexDirection: "row", alignItems: "center" },
  cardHeaderText: { flex: 1 },
  cardTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: "700" },
  hint: { color: colors.textMuted, fontSize: 13, lineHeight: 18, marginTop: 2 },
  iconButton: { padding: 8 },
  usageRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 12, marginBottom: 6 },
  usageText: { color: colors.textSecondary, fontSize: 13, fontWeight: "600" },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceAlt, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4 },
  primaryButton: {
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: colors.accent,
    marginTop: 14,
  },
  primaryText: { color: colors.textOnColor, fontSize: 15, fontWeight: "700" },
  secondaryButton: {
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 10,
  },
  secondaryText: { color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
}));
