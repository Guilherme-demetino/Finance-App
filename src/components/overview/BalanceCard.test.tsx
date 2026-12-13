import { DARK_COLORS, LIGHT_COLORS } from "../../theme/palettes";
import { balanceColor } from "./BalanceCard";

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
