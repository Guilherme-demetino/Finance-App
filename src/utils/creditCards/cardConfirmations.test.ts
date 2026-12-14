import type { CardPurchaseRow, CreditCardRow } from "../../types";
import { cardConfirmationText } from "./cardConfirmations";
import type { Invoice } from "./creditCards";

const card = { id: 1, name: "Nubank" } as CreditCardRow;
const invoice = (over: Partial<Invoice> = {}) =>
  ({ label: "dez/2026", total: 250, status: "closed", closingDate: "05/12/2026", purchases: [{}, {}], ...over }) as Invoice;

describe("cardConfirmationText", () => {
  it("pagar fatura avisa que não cria outra despesa, e se ainda está aberta", () => {
    const closed = cardConfirmationText({ kind: "pay", card, invoice: invoice() });
    expect(closed).toMatchObject({ title: "Pagar fatura", confirmLabel: "Pagar", destructive: false });
    expect(closed.message).toContain("R$ 250,00");
    expect(closed.message).not.toContain("ainda está aberta");

    const open = cardConfirmationText({ kind: "pay", card, invoice: invoice({ status: "open" }) });
    expect(open.message).toContain("Ela ainda está aberta");
  });

  it("excluir fatura conta as compras no singular e no plural", () => {
    expect(cardConfirmationText({ kind: "delete-invoice", card, invoice: invoice() }).message).toContain("2 compras");
    expect(
      cardConfirmationText({ kind: "delete-invoice", card, invoice: invoice({ purchases: [{}] as Invoice["purchases"] }) }).message,
    ).toContain("1 compra,");
  });

  it("excluir compra parcelada fala das parcelas não pagas", () => {
    const purchase = (group: string | null) => ({ description: "TV", installment_group_id: group }) as CardPurchaseRow;
    expect(cardConfirmationText({ kind: "delete-purchase", card, purchase: purchase("g1") }).message).toContain("parcelas");
    expect(cardConfirmationText({ kind: "delete-purchase", card, purchase: purchase(null) }).message).toContain("A despesa dela também sai.");
  });

  it("ações que apagam ou desfazem são destrutivas", () => {
    expect(cardConfirmationText({ kind: "delete-card", card }).destructive).toBe(true);
    expect(cardConfirmationText({ kind: "undo", card, invoice: invoice() }).destructive).toBe(true);
  });
});
