import type { Theme } from "../../theme";
import type { BillStatus } from "../../utils/monthBills";

/** Cores de cada situação: a bolinha (contorno) e o texto. */
export function billStatusColors({ colors, isDark }: Theme, status: BillStatus): { ring: string; text: string } {
  switch (status) {
    case "done":
      return { ring: colors.income, text: colors.income };
    case "late":
      return { ring: colors.expense, text: colors.expense };
    case "today":
      return { ring: colors.categoryAmber, text: todayTextColor({ colors, isDark }) };
    case "upcoming":
      return { ring: colors.borderSubtle, text: colors.textMuted };
  }
}

/** Âmbar em texto pequeno não dá leitura no fundo claro: lá o "hoje" usa a cor do texto. */
export function todayTextColor({ colors, isDark }: Pick<Theme, "colors" | "isDark">): string {
  return isDark ? colors.categoryAmber : colors.textPrimary;
}
