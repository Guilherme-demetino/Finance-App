import { useState } from "react";

import type { CreditCardInput } from "../database/creditCards";
import type { CardPurchaseRow, CreditCardRow } from "../types";
import { planCardImport } from "../utils/creditCards/cardImport";
import { cardConfirmationText, type CardConfirmation } from "../utils/creditCards/cardConfirmations";
import { formatRef } from "../utils/creditCards/creditCards";
import type { ImportedTransaction } from "../utils/statements/importCsv";
import { useCreditCards, type ActionResult, type CardView, type PurchaseFormData } from "./useCreditCards";

export type CardFormState = { card: CreditCardRow | null };
export type PurchaseFormState = { card: CreditCardRow; purchase: CardPurchaseRow | null };
/** Fatura lida de um arquivo, esperando a conferência do usuário. `ref` é a fatura que ele escolheu (senão, a detectada). */
export type ImportDraft = { card: CreditCardRow; candidates: ImportedTransaction[]; ref: string | null };

/**
 * Estado e ações da tela de Cartões: formulários abertos, importação de fatura em conferência,
 * confirmação pendente, aviso no topo e quais faturas aparecem. A tela só desenha.
 */
export function useCardsScreen() {
  const cards = useCreditCards();

  const [cardForm, setCardForm] = useState<CardFormState | null>(null);
  const [purchaseForm, setPurchaseForm] = useState<PurchaseFormState | null>(null);
  const [confirmation, setConfirmation] = useState<CardConfirmation | null>(null);
  const [importDraft, setImportDraft] = useState<ImportDraft | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showPaid, setShowPaid] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const openCardForm = (card: CreditCardRow | null) => {
    setFormError(null);
    setCardForm({ card });
  };
  const openPurchaseForm = (card: CreditCardRow, purchase: CardPurchaseRow | null) => {
    setFormError(null);
    setPurchaseForm({ card, purchase });
  };

  /** Fecha o formulário se deu certo; senão deixa aberto com o erro à vista. */
  const finishForm = (result: ActionResult, close: () => void, success: string) => {
    if (result.ok) {
      setFormError(null);
      close();
      setNotice(success);
    } else {
      setFormError(result.error);
    }
  };

  const handleSaveCard = async (input: CreditCardInput) => {
    const editing = cardForm?.card ?? null;
    finishForm(await cards.saveCard(editing?.id ?? null, input), () => setCardForm(null), editing ? "Cartão atualizado." : "Cartão criado.");
  };

  const handleSavePurchase = async (form: PurchaseFormData) => {
    if (!purchaseForm) return;
    const { card, purchase } = purchaseForm;
    const result = purchase ? await cards.editPurchase(purchase, card, form) : await cards.addPurchase(card, form);
    finishForm(result, () => setPurchaseForm(null), purchase ? "Compra atualizada." : "Compra lançada.");
  };

  const importPlan = importDraft
    ? planCardImport({
        candidates: importDraft.candidates,
        card: importDraft.card,
        purchases: cards.purchases,
        payments: cards.payments,
        today: new Date(),
        ref: importDraft.ref ?? undefined,
      })
    : null;

  const handleStartImport = async (card: CreditCardRow) => {
    setNotice(null);
    setFormError(null);
    const read = await cards.readInvoiceFile();
    if (read.status === "cancelled") return;
    if (read.status === "error") {
      setNotice(read.error);
      return;
    }
    setImportDraft({ card, candidates: read.candidates, ref: null });
  };

  const handleConfirmImport = async () => {
    if (!importDraft || !importPlan) return;
    setIsImporting(true);
    const result = await cards.importInvoice(importDraft.card, importPlan);
    setIsImporting(false);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    const { purchasesCount, creditsCount } = importPlan;
    const parts = [
      purchasesCount > 0 ? `${purchasesCount} ${purchasesCount === 1 ? "compra" : "compras"}` : null,
      creditsCount > 0 ? `${creditsCount} ${creditsCount === 1 ? "crédito" : "créditos"}` : null,
    ].filter((part) => part !== null);
    setImportDraft(null);
    setNotice(`Importado na fatura de ${formatRef(importPlan.ref)}: ${parts.join(" e ")}.`);
  };

  const handleConfirm = async () => {
    const current = confirmation;
    if (!current) return;
    setConfirmation(null);
    let result: ActionResult;
    let success: string;
    switch (current.kind) {
      case "delete-card":
        result = await cards.removeCard(current.card.id);
        success = "Cartão excluído.";
        break;
      case "pay":
        result = await cards.payInvoice(current.card, current.invoice);
        success = "Fatura marcada como paga.";
        break;
      case "undo":
        result = await cards.undoPayment(current.card, current.invoice);
        success = "Pagamento desfeito. A fatura voltou a ficar em aberto.";
        break;
      case "delete-purchase":
        result = await cards.removeInstallments(current.purchase);
        success = "Compra excluída.";
        break;
      case "delete-invoice":
        result = await cards.removeInvoice(current.invoice);
        success = `Fatura ${current.invoice.label} excluída.`;
        break;
    }
    setNotice(result.ok ? success : result.error);
  };

  const visibleInvoices = (view: CardView) => (showPaid ? view.invoices : view.invoices.filter((invoice) => invoice.status !== "paid"));
  const paidCount = cards.views.reduce((sum, view) => sum + view.invoices.filter((invoice) => invoice.status === "paid").length, 0);
  const confirmText = confirmation ? cardConfirmationText(confirmation) : null;


  return {
    cards,
    cardForm,
    setCardForm,
    purchaseForm,
    setPurchaseForm,
    confirmation,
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
  };
}
