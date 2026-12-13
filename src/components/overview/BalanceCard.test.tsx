import { DARK_COLORS, LIGHT_COLORS } from "../../theme/palettes";
import { balanceColor, budgetBarColor, budgetUsage } from "./BalanceCard";

describe("balanceColor", () => {
  it.each([
    ["escuro", DARK_COLORS],
    ["claro", LIGHT_COLORS],
  ])("no tema %s: verde se sobra, vermelho se falta, neutro se zero", (_name, colors) => {
    expect(balanceColor(150.5, colors)).toBe(colors.income);
    expect(balanceColor(-20, colors)).toBe(colors.expense);
    expect(balanceColor(0, colors)).toBe(colors.textSecondary);
  });

  it("menos de meio centavo conta como zero (arredondamento não pinta o saldo)", () => {
    expect(balanceColor(0.004, DARK_COLORS)).toBe(DARK_COLORS.textSecondary);
    expect(balanceColor(-0.004, DARK_COLORS)).toBe(DARK_COLORS.textSecondary);
    expect(balanceColor(0.01, DARK_COLORS)).toBe(DARK_COLORS.income);
  });
});

describe("orçamento usado", () => {
  it("sem orçamento (ou zero), não há barra", () => {
    expect(budgetUsage(500, null)).toBeNull();
    expect(budgetUsage(500, 0)).toBeNull();
  });

  it("é o gasto dividido pelo orçamento, e pode passar de 100%", () => {
    expect(budgetUsage(720, 1000)).toBeCloseTo(0.72);
    expect(budgetUsage(1500, 1000)).toBeCloseTo(1.5);
  });

  it("cor: destaque até 80%, âmbar a partir de 80% e vermelho a partir de 100%", () => {
    expect(budgetBarColor(0.79, DARK_COLORS)).toBe(DARK_COLORS.accent);
    expect(budgetBarColor(0.8, DARK_COLORS)).toBe(DARK_COLORS.categoryAmber);
    expect(budgetBarColor(0.99, DARK_COLORS)).toBe(DARK_COLORS.categoryAmber);
    expect(budgetBarColor(1, DARK_COLORS)).toBe(DARK_COLORS.expense);
  });
});
