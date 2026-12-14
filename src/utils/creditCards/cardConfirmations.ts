import type { CardPurchaseRow, CreditCardRow } from "../../types";
import type { Invoice } from "./creditCards";
import { formatCurrency } from "../currency";

/** Ação da tela de Cartões que pede confirmação antes de acontecer. */
export type CardConfirmation =
  | { kind: "delete-card"; card: CreditCardRow }
  | { kind: "pay"; card: CreditCardRow; invoice: Invoice }
  | { kind: "undo"; card: CreditCardRow; invoice: Invoice }
  | { kind: "delete-purchase"; card: CreditCardRow; purchase: CardPurchaseRow }
  | { kind: "delete-invoice"; card: CreditCardRow; invoice: Invoice };

export interface ConfirmationText {
  title: string;
  message: string;
  confirmLabel: string;
  destructive: boolean;
}

/** Título, texto e botão do pop-up de confirmação de cada ação da tela de Cartões. */
export function cardConfirmationText(confirmation: CardConfirmation): ConfirmationText {
  switch (confirmation.kind) {
    case "delete-card":
      return {
        title: "Excluir cartão",
        message: `Apagar o cartão ${confirmation.card.name}, as compras e os pagamentos dele? As despesas dessas compras também saem das suas despesas.`,
        confirmLabel: "Excluir",
        destructive: true,
      };
    case "pay":
      return {
        title: "Pagar fatura",
        message: `Marcar a fatura ${confirmation.invoice.label} do ${confirmation.card.name} como paga (${formatCurrency(confirmation.invoice.total)}). Isso não cria outra despesa: o gasto já entrou nas despesas, compra por compra, na data de cada uma.${
          confirmation.invoice.status === "open"
            ? ` Ela ainda está aberta: depois de paga, não recebe mais compras (até o fechamento, em ${confirmation.invoice.closingDate}). Para lançar outra compra, desfaça o pagamento.`
            : ""
        }`,
        confirmLabel: "Pagar",
        destructive: false,
      };
    case "undo":
      return {
        title: "Desfazer pagamento",
        message: `A fatura ${confirmation.invoice.label} volta a ficar em aberto. As despesas das compras não mudam.`,
        confirmLabel: "Desfazer",
        destructive: true,
      };
    case "delete-invoice": {
      const count = confirmation.invoice.purchases.length;
      return {
        title: "Excluir fatura inteira",
        message: `Apagar a fatura ${confirmation.invoice.label} do ${confirmation.card.name}: ${count} ${count === 1 ? "compra" : "compras"}, ${formatCurrency(confirmation.invoice.total)}? As despesas dessas compras também saem. As parcelas que estão em outras faturas continuam lá.`,
        confirmLabel: "Excluir fatura",
        destructive: true,
      };
    }
    case "delete-purchase": {
      const isSeries = confirmation.purchase.installment_group_id !== null;
      return {
        title: "Excluir compra",
        message: isSeries
          ? `Apagar "${confirmation.purchase.description}" e as parcelas que ainda não foram pagas (e as despesas delas)? As de faturas já pagas ficam.`
          : `Apagar "${confirmation.purchase.description}" da fatura? A despesa dela também sai.`,
        confirmLabel: "Excluir",
        destructive: true,
      };
    }
  }
}
