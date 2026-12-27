import React from "react";
import { StyleSheet, Text as RNText, View } from "react-native";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";

import { CalendarPicker } from "./CalendarPicker";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let tree: ReactTestRenderer;
beforeEach(() => {
  act(() => {
    tree = create(<CalendarPicker visible value={new Date(2026, 11, 27)} onClose={jest.fn()} onSelect={jest.fn()} />);
  });
});
afterEach(() => act(() => tree.unmount()));

const texts = () => tree.root.findAllByType(RNText).map((node) => [node.props.children].flat().join(""));
const isColumn = (node: ReactTestInstance) => String(StyleSheet.flatten(node.props.style)?.width).startsWith("14.28");
const textIn = (node: ReactTestInstance) => node.findAllByType(RNText).map((t) => String(t.props.children)).join("");

describe("calendário dos formulários", () => {
  it("cada dia da semana fica na coluna dos seus dias", () => {
    const columns = tree.root.findAllByType(View).filter(isColumn).map(textIn);

    // Sete letras com a mesma largura das colunas dos dias; 1º de dezembro de 2026 é uma terça.
    expect(columns.slice(0, 7)).toEqual(["D", "S", "T", "Q", "Q", "S", "S"]);
    const days = columns.slice(7);
    expect(days.indexOf("1") % 7).toBe(2);
    expect(days.indexOf("27") % 7).toBe(0);
  });

  it("as setas trocam de mês, inclusive na virada do ano", () => {
    const press = (label: string) => act(() => tree.root.findAllByProps({ accessibilityLabel: label })[0].props.onPress());
    expect(texts()).toContain("Dezembro 2026");
    press("Próximo mês");
    expect(texts()).toContain("Janeiro 2027");
    press("Mês anterior");
    press("Mês anterior");
    expect(texts()).toContain("Novembro 2026");
  });
});
