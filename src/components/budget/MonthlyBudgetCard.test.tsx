import React from "react";
import { Text as RNText } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import type { MonthPace } from "../../utils/budget/monthBudget";
import { MonthlyBudgetCard } from "./MonthlyBudgetCard";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DEC_28: MonthPace = { kind: "current", daysLeft: 4, elapsedPercent: 90, lastDay: "31/12" };

function textFor(over: Partial<React.ComponentProps<typeof MonthlyBudgetCard>> = {}) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<MonthlyBudgetCard budget={5000} spent={3960} pace={DEC_28} focusedAccount={null} onSaveBudget={jest.fn()} {...over} />);
  });
  const text = tree.root
    .findAllByType(RNText)
    .map((node) => node.props.accessibilityLabel ?? [node.props.children].flat(Infinity).join(""))
    .join(" | ");
  act(() => tree.unmount());
  return text;
}

describe("cartão do orçamento do mês", () => {
  it("mostra quanto resta, quanto dá por dia e o ponto do mês", () => {
    const text = textFor();
    for (const part of ["Ainda pode gastar", "R$ 1.040,00", "≈ R$ 260,00 por dia até 31/12", "Gastou R$ 3.960,00 (79%)", "Hoje: 90% do mês"])
      expect(text).toContain(part);
    expect(text).not.toContain("Soma todas as contas");
  });

  it("passou do orçamento: mostra quanto, sem valor por dia", () => {
    const text = textFor({ spent: 5200 });
    expect(text).toContain("Passou do orçamento");
    expect(text).toContain("R$ 200,00");
    expect(text).not.toContain("por dia");
  });

  it("no último dia não divide por dia", () => {
    expect(textFor({ pace: { ...DEC_28, daysLeft: 1 } })).toContain("Hoje é o último dia do mês");
  });

  it("mês passado: diz quanto sobrou, sem ritmo", () => {
    const text = textFor({ pace: { kind: "past" } });
    expect(text).toContain("Sobrou do orçamento");
    expect(text).not.toContain("por dia");
    expect(text).not.toContain("Hoje:");
  });

  it("sem orçamento convida a definir e conta o que já foi gasto", () => {
    expect(textFor({ budget: null })).toContain("Você já gastou R$ 3.960,00.");
  });
});
