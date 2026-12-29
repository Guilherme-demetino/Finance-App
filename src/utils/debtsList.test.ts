import type { DebtRow } from "../types";
import { debtReminder, debtStatus, isDebtTransaction, personInitials, recentPeople, sortDebts, summarizeSide } from "./debts";

const TODAY = new Date(2026, 11, 28, 15);
const debt = (over: Partial<DebtRow> = {}): DebtRow => ({
  id: 1, person: "João", amount: 150, type: "lent", description: null, date: "01/12/2026",
  status: "pending", settled_date: null, due_date: null, paid_amount: 0, ...over,
});

describe("lista de dívidas", () => {
  it("prazo em palavras", () => {
    const text = (due_date: string | null, date = "01/12/2026") => debtStatus({ due_date, date }, TODAY).text;
    expect(text("25/12/2026")).toBe("Era dia 25/12 · atrasada há 3 dias");
    expect(text("27/12/2026")).toBe("Era dia 27/12 · atrasada há 1 dia");
    expect(text("28/12/2026")).toBe("Vence hoje");
    expect(text("30/12/2026")).toBe("Até 30/12");
    expect(text("15/01/2027")).toBe("Até 15/01/2027");
    expect(text(null, "10/11/2025")).toBe("Sem data · desde 10/11/2025");
    expect(debtStatus(debt({ due_date: "28/12/2026" }), TODAY).isLate).toBe(false);
  });

  it("ordem: mais atrasada, próximas, sem data (a mais nova antes)", () => {
    const ids = sortDebts(
      [debt({ id: 1 }), debt({ id: 2, due_date: "10/01/2027" }), debt({ id: 3, due_date: "20/12/2026" }), debt({ id: 4 }), debt({ id: 5, due_date: "01/12/2026" })],
      TODAY,
    ).map(({ id }) => id);
    expect(ids).toEqual([5, 3, 2, 4, 1]);
  });

  it("resumo de cada lado", () => {
    const debts = [debt({ due_date: "20/12/2026" }), debt({ id: 2, due_date: "21/12/2026" }), debt({ id: 3, type: "borrowed", person: "Mãe", due_date: "15/01/2027" })];
    expect(summarizeSide(debts, "lent", TODAY)).toEqual({ text: "2 atrasadas", isLate: true });
    expect(summarizeSide(debts, "borrowed", TODAY)).toEqual({ text: "Próxima: Mãe, 15/01", isLate: false });
    expect(summarizeSide([debt()], "lent", TODAY).text).toBe("Sem data marcada");
    expect(summarizeSide([], "lent", TODAY).text).toBe("Nada pendente");
  });

  it("iniciais", () => {
    expect(["João", "Mãe", "Lucas Prado", "ana de souza", "Z"].map(personInitials)).toEqual(["Jo", "Mã", "LP", "AS", "Z"]);
  });

  it("mensagem de lembrete cobra só o que falta", () => {
    expect(debtReminder(debt({ description: "Almoço", due_date: "25/12/2026", paid_amount: 50 }), TODAY)).toBe(
      "Oi, João! Passando pra lembrar: Almoço, R$ 100, que venceu dia 25/12. Valeu!",
    );
    expect(debtReminder(debt(), TODAY)).toBe("Oi, João! Passando pra lembrar: R$ 150. Valeu!");
    expect(debtReminder(debt({ due_date: "28/12/2026" }), TODAY)).toContain("que vence hoje");
    expect(debtReminder(debt({ due_date: "10/01/2027" }), TODAY)).toContain("que vence dia 10/01");
  });

  it("pessoas recentes: sem repetir, da mais nova para a mais antiga", () => {
    const debts = [debt({ id: 1, person: "Mãe" }), debt({ id: 3, person: "ana" }), debt({ id: 2, person: "Ana " }), debt({ id: 4, person: "Léo" })];
    expect(recentPeople(debts)).toEqual(["Léo", "ana", "Mãe"]);
    expect(recentPeople(debts, 2)).toEqual(["Léo", "ana"]);
  });

  it("reconhece o lançamento de dívida pela categoria", () => {
    expect(isDebtTransaction({ category_id: " empréstimos " })).toBe(true);
    expect(isDebtTransaction({ category_id: "Lazer" })).toBe(false);
  });
});
