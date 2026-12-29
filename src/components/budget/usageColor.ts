import type { ThemeColors } from "../../theme";
import type { UsageLevel } from "../../utils/budget/monthBudget";

/** Verde dentro do limite, âmbar perto dele e vermelho quando chega ou passa. */
export function usageColor(level: UsageLevel, colors: ThemeColors): string {
  if (level === "over") return colors.expense;
  return level === "warning" ? colors.categoryAmber : colors.income;
}
