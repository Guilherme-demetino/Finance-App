import { useState } from "react";
import { ScrollView, View } from "react-native";

import { AppButton, IconButton } from "../../components/common/AppButton";
import { EmptyState } from "../../components/common/EmptyState";
import { CardFormModal } from "../../components/creditCards/CardFormModal";
import { CreditCardSection } from "../../components/creditCards/CreditCardSection";
import { InvoiceImportModal } from "../../components/creditCards/InvoiceImportModal";
import { PurchaseFormModal } from "../../components/creditCards/PurchaseFormModal";
import { ConfirmModal } from "../../components/common/ConfirmModal";
import { SkeletonCard } from "../../components/common/Skeleton";
import { useCardsScreen } from "../../hooks/useCardsScreen";
import { DASHBOARD_BOTTOM_SPACE } from "../../styles/dashboardStyles";
import { makeStyles, Text } from "../../theme";

/** A regra que mais confunde: a compra já é a despesa; pagar a fatura não lança de novo. */
const CARD_RULE =
  "Cada compra no cartão entra nas despesas na data da compra, com a categoria escolhida: o gasto aparece no mês em " +
  "que aconteceu. Pagar a fatura só a marca como paga e não cria outra despesa, para o mesmo gasto não ser contado " +
  "duas vezes.";

/** Cartões de crédito: limite usado, faturas (aberta, fechada, vencida, paga), compras parceladas e o pagamento da fatura. */
export default function CardsScreen() {
  const styles = useStyles();
  const {
    cards,
    cardForm,
    setCardForm,
    purchaseForm,
    setPurchaseForm,
    setConfirmation,
    confirmText,
    importDraft,
    setImportDraft,
    importPlan,
    isImporting,
    expanded,
    setExpanded,
    showPaid,
    setShowPaid,
    paidCount,
    visibleInvoices,
    formError,
    notice,
    openCardForm,
    openPurchaseForm,
    handleSaveCard,
    handleSavePurchase,
    handleStartImport,
    handleConfirmImport,
    handleConfirm,
  } = useCardsScreen();
  const [showRule, setShowRule] = useState(false);
  const hasCards = cards.views.length > 0;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.headerTitle} accessibilityRole="header">
            Cartões e faturas
          </Text>
          {hasCards ? (
            <IconButton
              icon={showRule ? "information-circle" : "information-circle-outline"}
              onPress={() => setShowRule(!showRule)}
              accessibilityLabel={showRule ? "Esconder como funcionam as faturas" : "Como funcionam as faturas"}
            />
          ) : null}
          {/* Ícone de cartão (e não "+") para não parecer o "+" flutuante, que lança uma transação. */}
          <AppButton size="sm" icon="card-outline" label="Novo cartão" onPress={() => openCardForm(null)} accessibilityLabel="Adicionar cartão" />
        </View>

        {/* Com cartões, a regra fica atrás do "i"; sem cartões, aparece no estado vazio. */}
        {hasCards && showRule ? (
          <View style={styles.ruleBox}>
            <Text style={styles.ruleText}>{CARD_RULE}</Text>
          </View>
        ) : null}

        {notice !== null ? (
          <View style={styles.noticeBox} accessibilityRole="alert">
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}

        {/* Primeira leitura dos cartões: dois cartões em blocos cinza no lugar da tela vazia. */}
        {cards.isLoading ? (
          <>
            <SkeletonCard rows={3} />
            <SkeletonCard rows={3} />
          </>
        ) : null}

        {!cards.isLoading && !hasCards ? (
          <View style={styles.card}>
            <EmptyState
              compact
              icon="card-outline"
              title="Nenhum cartão ainda"
              message="Cadastre um cartão com os dias de fechamento e de vencimento para acompanhar a fatura, o limite e as parcelas."
              actionLabel="Adicionar cartão"
              onAction={() => openCardForm(null)}
            />
            <Text style={styles.ruleText}>{CARD_RULE}</Text>
          </View>
        ) : null}

        {cards.views.map((view) => (
          <CreditCardSection
            key={view.card.id}
            view={view}
            invoices={visibleInvoices(view)}
            expanded={expanded}
            onToggleInvoice={(key) => setExpanded(expanded === key ? null : key)}
            onEditCard={openCardForm}
            onOpenPurchase={openPurchaseForm}
            onImport={handleStartImport}
            onConfirm={setConfirmation}
          />
        ))}

        {paidCount > 0 ? (
          <AppButton
            variant="outline"
            label={showPaid ? "Esconder faturas pagas" : `Mostrar faturas pagas (${paidCount})`}
            onPress={() => setShowPaid(!showPaid)}
          />
        ) : null}
      </ScrollView>

      <CardFormModal
        visible={cardForm !== null}
        card={cardForm?.card ?? null}
        onClose={() => setCardForm(null)}
        onSave={handleSaveCard}
        errorMessage={formError}
      />
      <PurchaseFormModal
        visible={purchaseForm !== null}
        card={purchaseForm?.card ?? null}
        purchase={purchaseForm?.purchase ?? null}
        categoryOptions={cards.categoryOptions}
        onClose={() => setPurchaseForm(null)}
        onSave={handleSavePurchase}
        errorMessage={formError}
      />
      <InvoiceImportModal
        visible={importDraft !== null}
        cardName={importDraft?.card.name ?? ""}
        plan={importPlan}
        onSelectRef={(ref) => setImportDraft((draft) => (draft ? { ...draft, ref } : draft))}
        onConfirm={handleConfirmImport}
        onClose={() => setImportDraft(null)}
        isBusy={isImporting}
        errorMessage={formError}
      />
      <ConfirmModal
        visible={confirmText !== null}
        title={confirmText?.title ?? ""}
        message={confirmText?.message ?? ""}
        confirmLabel={confirmText?.confirmLabel}
        destructive={confirmText?.destructive}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmation(null)}
      />
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  headerTitle: { flex: 1, color: colors.textPrimary, fontSize: 20, fontWeight: "700" },
  // Folga embaixo para a barra de abas flutuante e o botão "+" não cobrirem o fim da lista.
  content: { padding: 16, paddingBottom: DASHBOARD_BOTTOM_SPACE },
  ruleBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  ruleText: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  noticeBox: {
    backgroundColor: `${colors.accent}26`,
    borderColor: colors.accent,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  noticeText: { color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
}));
