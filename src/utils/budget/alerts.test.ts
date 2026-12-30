import type { DebtRow } from "../../types";
import { buildAlerts } from "./alerts";
import type { InvoiceDue } from "../creditCards/creditCards";

const TODAY = new Date(2026, 8, 18); // 18/09/2026

function makeDebt(overrides: Partial<DebtRow> = {}): DebtRow {
  return {
    id: 1,
    person: "João",
    amount: 200,
    type: "lent",
    description: null,
    date: "01/09/2026",
    status: "pending",
    settled_date: null,
    due_date: null,
    ...overrides,
  };
}

const base = { budget: null, totalExpense: 0, categories: [], pendingDebts: [], today: TODAY };

describe("buildAlerts - orçamento e metas", () => {
  it("não avisa abaixo de 80%", () => {
    expect(buildAlerts({ ...base, budget: 1000, totalExpense: 700 })).toEqual([]);
  });

  it("avisa (amarelo) a partir de 80% do orçamento", () => {
    const [alert] = buildAlerts({ ...base, budget: 1000, totalExpense: 850 });
    expect(alert.level).toBe("warning");
    expect(alert.detail).toContain("85%");
  });

  it("marca como estourado (vermelho) quando passa do orçamento", () => {
    const [alert] = buildAlerts({ ...base, budget: 1000, totalExpense: 1200 });
    expect(alert.level).toBe("danger");
    expect(alert.detail).toBe("Estourou em R$ 200,00");
  });

  it("avisa por categoria e ignora as sem meta", () => {
    const alerts = buildAlerts({
      ...base,
      categories: [
        { category: "Lazer", spent: 90, goal: 100 },
        { category: "Moradia", spent: 500, goal: null },
        { category: "Saúde", spent: 130, goal: 100 },
      ],
    });
    expect(alerts.map((a) => a.id)).toEqual(["category-Saúde", "category-Lazer"]);
    expect(alerts[0].level).toBe("danger");
    expect(alerts[1].level).toBe("warning");
  });

  it("não fala de orçamento quando includeSpendingAlerts é false", () => {
    expect(
      buildAlerts({
        ...base,
        budget: 100,
        totalExpense: 500,
        includeSpendingAlerts: false,
      }),
    ).toEqual([]);
  });
});

describe("buildAlerts - dívidas", () => {
  it("avisa dívida vencida em vermelho, cobrando ou pagando conforme o tipo", () => {
    const alerts = buildAlerts({
      ...base,
      pendingDebts: [
        makeDebt({ id: 1, due_date: "10/09/2026", type: "lent" }),
        makeDebt({ id: 2, person: "Ana", due_date: "01/09/2026", type: "borrowed" }),
      ],
    });
    expect(alerts.map((a) => a.level)).toEqual(["danger", "danger"]);
    expect(alerts[0].title).toBe("Cobrar João");
    expect(alerts[1].title).toBe("Pagar Ana");
  });

  it("parcelada: avisa a parcela da vez, com o valor dela", () => {
    const trip = makeDebt({ id: 1, amount: 300, due_date: "20/08/2026", installments: 3 });
    const [late] = buildAlerts({ ...base, pendingDebts: [trip] });
    expect(late).toMatchObject({ level: "danger" });
    expect(late.detail).toMatch(/Venceu em 20\/08\/2026 · .*100,00 · parcela 1 de 3/);
    const [soon] = buildAlerts({ ...base, pendingDebts: [{ ...trip, paid_amount: 100 }] });
    expect(soon.detail).toMatch(/Vence em 2 dias · .*100,00 · parcela 2 de 3/);
  });

  it("avisa hoje e nos próximos 3 dias, mas não além", () => {
    const alerts = buildAlerts({
      ...base,
      pendingDebts: [
        makeDebt({ id: 1, due_date: "18/09/2026" }),
        makeDebt({ id: 2, due_date: "20/09/2026" }),
        makeDebt({ id: 3, due_date: "21/09/2026" }),
        makeDebt({ id: 4, due_date: "22/09/2026" }),
        makeDebt({ id: 5, due_date: null }),
      ],
    });
    expect(alerts.map((a) => a.id)).toEqual(["debt-1", "debt-2", "debt-3"]);
    expect(alerts[0].detail).toContain("Vence hoje");
    expect(alerts[1].detail).toContain("Vence em 2 dias");
  });

  it("coloca os graves antes dos avisos", () => {
    const alerts = buildAlerts({
      ...base,
      budget: 1000,
      totalExpense: 900,
      pendingDebts: [makeDebt({ due_date: "01/09/2026" })],
    });
    expect(alerts.map((a) => a.level)).toEqual(["danger", "warning"]);
  });
});

describe("buildAlerts - faturas de cartão", () => {
  const invoice = (over: Partial<InvoiceDue> = {}): InvoiceDue => ({
    id: "invoice-1-2026-09",
    cardId: 1,
    cardName: "Nubank",
    ref: "2026-09",
    amount: 800,
    dueDate: "20/09/2026",
    status: "closed",
    ...over,
  });

  it("fatura vencida é grave; perto de vencer é aviso; longe não avisa", () => {
    const alerts = buildAlerts({
      ...base,
      invoices: [
        invoice({ id: "a", dueDate: "10/09/2026" }),
        invoice({ id: "b", dueDate: "18/09/2026" }),
        invoice({ id: "c", dueDate: "21/09/2026" }),
        invoice({ id: "d", dueDate: "22/09/2026" }),
      ],
    });

    expect(alerts.map((a) => [a.id, a.level])).toEqual([
      ["a", "danger"],
      ["b", "warning"],
      ["c", "warning"],
    ]);
    expect(alerts[0].title).toBe("Fatura Nubank");
    expect(alerts[0].detail).toBe("Venceu em 10/09/2026 · R$ 800,00");
    expect(alerts[1].detail).toContain("Vence hoje");
    expect(alerts[2].detail).toContain("Vence em 3 dias");
  });

  it("aparece também ao olhar outro mês (como as dívidas)", () => {
    const alerts = buildAlerts({ ...base, includeSpendingAlerts: false, invoices: [invoice()] });

    expect(alerts).toHaveLength(1);
  });

  it("sem faturas nada muda", () => {
    expect(buildAlerts(base)).toEqual([]);
  });
});
