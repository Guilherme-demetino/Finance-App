import { Ionicons } from "@expo/vector-icons";
import { ScrollView, TouchableOpacity, View } from "react-native";

import { CardFormModal } from "../../components/cards/CardFormModal";
import { CreditCardSection } from "../../components/cards/CreditCardSection";
import { InvoiceImportModal } from "../../components/cards/InvoiceImportModal";
import { PurchaseFormModal } from "../../components/cards/PurchaseFormModal";
import { ConfirmModal } from "../../components/ConfirmModal";
import { SkeletonCard } from "../../components/Skeleton";
import { useCardsScreen } from "../../hooks/useCardsScreen";
import { DASHBOARD_BOTTOM_SPACE } from "../../styles/dashboardStyles";
import { makeStyles, Text, useTheme } from "../../theme";

/** Cartões de crédito: limite usado, faturas (aberta, fechada, vencida, paga), compras parceladas e o pagamento da fatura. */
export default function CardsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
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

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.headerTitle} accessibilityRole="header">
            Cartões e faturas
          </Text>
          <TouchableOpacity onPress={() => openCardForm(null)} style={styles.addButton} accessibilityRole="button" accessibilityLabel="Adicionar cartão">
            <Ionicons name="add" size={20} color={colors.textPrimary} />
            <Text style={styles.addText}>Novo cartão</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.intro}>
          Cada compra no cartão entra nas despesas na data da compra, com a categoria escolhida: o gasto aparece no mês em
          que aconteceu. Pagar a fatura só a marca como paga e não cria outra despesa, para o mesmo gasto não ser contado
          duas vezes.
        </Text>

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

        {!cards.isLoading && cards.views.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Nenhum cartão ainda</Text>
            <Text style={styles.hint}>
              Cadastre um cartão com os dias de fechamento e de vencimento para acompanhar a fatura, o limite e as
              parcelas.
            </Text>
            <TouchableOpacity onPress={() => openCardForm(null)} style={styles.primaryButton} accessibilityRole="button">
              <Text style={styles.primaryText}>Adicionar cartão</Text>
            </TouchableOpacity>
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
          <TouchableOpacity onPress={() => setShowPaid(!showPaid)} style={styles.secondaryButton} accessibilityRole="button">
            <Text style={styles.secondaryText}>{showPaid ? "Esconder faturas pagas" : `Mostrar faturas pagas (${paidCount})`}</Text>
          </TouchableOpacity>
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
  header: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  headerTitle: { flex: 1, color: colors.textPrimary, fontSize: 20, fontWeight: "700" },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addText: { color: colors.textPrimary, fontSize: 14, fontWeight: "600" },
  // Folga embaixo para a barra de abas flutuante e o botão "+" não cobrirem o fim da lista.
  content: { padding: 16, paddingBottom: DASHBOARD_BOTTOM_SPACE },
  intro: { color: colors.textMuted, fontSize: 13, lineHeight: 18, marginBottom: 16 },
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
  cardTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: "700" },
  hint: { color: colors.textMuted, fontSize: 13, lineHeight: 18, marginTop: 2 },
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
  },
  secondaryText: { color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
}));
