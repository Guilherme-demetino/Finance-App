import type { CategoryBudgetItem } from "../../hooks/budget/useCategoryBudgets";
import { coverSuggestion, isBudgetExpense, monthlyAverages, monthPace, splitByGoal, unassignedBudget, usageLevel, usagePercent } from "./monthBudget";

const item = (category: string, spent: number, goal: number | null): CategoryBudgetItem => ({
  id: 1,
  category,
  color: "",
  spent,
  goal,
  repeatMonthly: false,
});

it("o orçamento não soma receitas, transferências nem acerto de dívidas", () => {
  expect(isBudgetExpense({ type: "expense", category_id: "Lazer" })).toBe(true);
  expect(isBudgetExpense({ type: "income", category_id: "Lazer" })).toBe(false);
  expect(isBudgetExpense({ type: "expense", category_id: "Lazer", transfer_group_id: "t1" })).toBe(false);
  expect(isBudgetExpense({ type: "expense", category_id: "Empréstimos" })).toBe(false);
});

describe("monthPace", () => {
  const dec = { month: "12", year: "2026" };

  it("conta hoje nos dias que faltam", () => {
    expect(monthPace(dec, { day: "28", ...dec })).toEqual({ kind: "current", daysLeft: 4, elapsedPercent: 90, lastDay: "31/12" });
    expect(monthPace(dec, { day: "31", ...dec })).toMatchObject({ daysLeft: 1, elapsedPercent: 100 });
  });

  it("fevereiro bissexto tem 29 dias", () => {
    const feb = { month: "02", year: "2028" };
    expect(monthPace(feb, { day: "01", ...feb })).toMatchObject({ daysLeft: 29, lastDay: "29/02" });
  });

  it("outros meses não têm ritmo, também na virada do ano", () => {
    const today = { day: "28", ...dec };
    expect(monthPace({ month: "01", year: "2027" }, today)).toEqual({ kind: "future" });
    expect(monthPace({ month: "11", year: "2026" }, today)).toEqual({ kind: "past" });
  });
});

describe("uso do limite", () => {
  it("âmbar em 80% e vermelho em 100%, como nos avisos", () => {
    expect([79, 80, 99.9, 100, 120].map((spent) => usageLevel(spent, 100))).toEqual(["ok", "warning", "warning", "over", "over"]);
    expect(usageLevel(50, 0)).toBe("ok");
  });

  it("a porcentagem arredonda para baixo, sem erro de conta", () => {
    expect(usagePercent(99.6, 100)).toBe(99);
    expect(usagePercent(0.29, 1)).toBe(29);
    expect(usagePercent(10, 0)).toBe(0);
  });
});

describe("metas", () => {
  it("com meta: a mais perto do limite primeiro; sem meta: a que mais gastou", () => {
    const { withGoal, withoutGoal } = splitByGoal([item("A", 10, 100), item("B", 5, null), item("C", 90, 100), item("D", 50, null)]);
    expect(withGoal.map((row) => row.category)).toEqual(["C", "A"]);
    expect(withoutGoal.map((row) => row.category)).toEqual(["D", "B"]);
  });

  it("o que sobra do total; negativo quando as metas passam; null sem total ou sem metas", () => {
    expect(unassignedBudget(100, [item("A", 0, 60.1), item("B", 0, null)])).toBe(39.9);
    expect(unassignedBudget(50, [item("A", 0, 60)])).toBe(-10);
    expect(unassignedBudget(null, [item("A", 0, 60)])).toBeNull();
    expect(unassignedBudget(100, [item("A", 0, null)])).toBeNull();
  });
});

describe("cobrir com a sobra de outra", () => {
  const over = item("Restaurante", 410.1, 350);

  it("escolhe a que mais sobra, entre as que cobrem tudo", () => {
    const lazer = item("Lazer", 190, 500);
    expect(coverSuggestion(over, [over, item("Mercado", 1380, 1500), lazer])).toEqual({ donor: lazer, amount: 60.1 });
  });

  it("não sugere sem ter passado, sem sobra suficiente ou se a outra ficaria sem meta", () => {
    expect(coverSuggestion(item("A", 100, 100), [item("B", 0, 500)])).toBeNull();
    expect(coverSuggestion(over, [over, item("B", 450, 500), item("C", 0, null)])).toBeNull();
    expect(coverSuggestion(over, [over, item("B", 0, 60.1)])).toBeNull();
  });
});

describe("média dos meses anteriores", () => {
  it("soma por categoria e divide só pelos meses com gasto", () => {
    const row = (category_id: string, amount: number) => ({ category_id, amount });
    expect(monthlyAverages([[row("Mercado", 100), row("mercado ", 50)], [row("Mercado", 151), row("Lazer", 30)], []])).toEqual({
      mercado: 151,
      lazer: 15,
    });
    expect(monthlyAverages([[], [], []])).toEqual({});
  });
});
