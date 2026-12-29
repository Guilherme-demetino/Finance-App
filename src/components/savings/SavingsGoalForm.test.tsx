import React from "react";
import { Text as RNText, TextInput, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import type { SavingsGoalRow } from "../../types";
import { SavingsGoalForm } from "./SavingsGoalForm";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("react-native-reanimated", () => jest.requireActual("../../test/reanimatedMock").createReanimatedMock());
// O calendário tem testes próprios.
jest.mock("../forms/CalendarPicker", () => ({ CalendarPicker: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mounted: ReactTestRenderer[] = [];

afterEach(() => {
  act(() => {
    mounted.splice(0).forEach((t) => t.unmount());
  });
});

const GOAL: SavingsGoalRow = {
  id: 7,
  name: "Viagem",
  target_amount: 5000,
  saved_amount: 1250.5,
  deadline: "31/12/2026",
  created_date: "01/09/2026",
  start_amount: 0,
};

type Props = React.ComponentProps<typeof SavingsGoalForm>;

function mount(over: Partial<Props> = {}) {
  const props: Props = {
    onClose: jest.fn(),
    onSave: jest.fn(),
    ...over,
  };
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<SavingsGoalForm {...props} />);
  });
  mounted.push(tree);
  return { tree, props };
}

const flat = (node: unknown): string => [node].flat(Infinity).join("");
const textOf = (tree: ReactTestRenderer) =>
  tree.root
    .findAllByType(RNText)
    .map((node) => flat(node.props.children))
    .join(" | ");

const field = (tree: ReactTestRenderer, label: string) => {
  const found = tree.root.findAllByType(TextInput).find((node) => node.props.accessibilityLabel === label);
  if (!found) throw new Error(`campo "${label}" não encontrado`);
  return found;
};

function button(tree: ReactTestRenderer, label: string) {
  const matches = tree.root
    .findAllByType(TouchableOpacity)
    .filter(
      (node) =>
        node.props.accessibilityLabel === label || node.findAllByType(RNText).some((t) => flat(t.props.children) === label),
    );
  if (matches.length === 0) throw new Error(`botão "${label}" não encontrado`);
  return matches[matches.length - 1];
}

const press = (tree: ReactTestRenderer, label: string) => act(() => button(tree, label).props.onPress());
const keys = (tree: ReactTestRenderer, ...digits: string[]) => digits.forEach((digit) => press(tree, digit));
const typeName = (tree: ReactTestRenderer, name: string) => act(() => field(tree, "Nome da meta").props.onChangeText(name));

describe("criar", () => {
  it("com meta: o botão só libera com valor e nome", () => {
    const { tree, props } = mount();
    expect(textOf(tree)).toContain("falta o valor da meta");
    expect(button(tree, "Criar meta").props.disabled).toBe(true);

    keys(tree, "2", "5", "00", "00");
    expect(textOf(tree)).toContain("escolha para quê");
    expect(button(tree, "Criar meta").props.disabled).toBe(true);

    press(tree, "Reserva");
    press(tree, "Criar meta");
    expect(props.onSave).toHaveBeenCalledWith({ name: "Reserva", targetAmount: 2500, savedAmount: 0, deadline: null });
  });

  it("o teclado muda o valor que está marcado: meta ou guardado", () => {
    const { tree, props } = mount();
    keys(tree, "5", "00", "00");
    press(tree, "Valor já guardado: R$ 0");
    keys(tree, "1", "00", "00");
    press(tree, "Casa");
    press(tree, "Criar meta");
    expect(props.onSave).toHaveBeenCalledWith({ name: "Casa", targetAmount: 500, savedAmount: 100, deadline: null });
  });

  it("sem meta: basta o nome, e pode começar do zero", () => {
    const { tree, props } = mount();
    press(tree, "Sem meta");
    expect(() => button(tree, "Escolher prazo")).toThrow();
    press(tree, "Viagem");
    press(tree, "Criar caixinha");
    expect(props.onSave).toHaveBeenLastCalledWith({ name: "Viagem", targetAmount: 0, savedAmount: 0, deadline: null });

    keys(tree, "8", "00", "00");
    press(tree, "Criar caixinha");
    expect(props.onSave).toHaveBeenLastCalledWith({ name: "Viagem", targetAmount: 0, savedAmount: 800, deadline: null });
  });

  it("outro nome é escrito no lugar do teclado e vira a ficha marcada", () => {
    const { tree, props } = mount();
    press(tree, "Sem meta");
    press(tree, "Escrever outro nome");
    typeName(tree, "  Caixinha do Nubank ");
    press(tree, "Pronto");
    expect(button(tree, "Caixinha do Nubank").props.accessibilityState).toEqual({ selected: true });
    press(tree, "Criar caixinha");
    expect(props.onSave).toHaveBeenCalledWith(expect.objectContaining({ name: "Caixinha do Nubank" }));
  });
});

describe("editar", () => {
  it("salvar sem mexer devolve os mesmos dados", () => {
    const { tree, props } = mount({ goal: GOAL });
    press(tree, "Salvar alterações");
    expect(props.onSave).toHaveBeenCalledWith({ name: "Viagem", targetAmount: 5000, savedAmount: 1250.5, deadline: "31/12/2026" });
  });

  it("muda nome e valores: o primeiro algarismo começa um valor novo", () => {
    const { tree, props } = mount({ goal: GOAL });
    keys(tree, "9", "0", "00", "00");
    press(tree, "Valor já guardado: R$ 1.250,50");
    keys(tree, "2", "0", "00", "00");
    press(tree, "Nome: Viagem");
    typeName(tree, "Viagem ao Japão");
    press(tree, "Pronto");
    press(tree, "Salvar alterações");
    expect(props.onSave).toHaveBeenCalledWith({ name: "Viagem ao Japão", targetAmount: 9000, savedAmount: 2000, deadline: "31/12/2026" });
  });

  it("dá para tirar o prazo", () => {
    const { tree, props } = mount({ goal: GOAL });
    press(tree, "Remover prazo");
    press(tree, "Salvar alterações");
    expect(props.onSave).toHaveBeenCalledWith(expect.objectContaining({ deadline: null }));
  });

  it("apagar o nome trava o salvar", () => {
    const { tree } = mount({ goal: GOAL });
    press(tree, "Nome: Viagem");
    typeName(tree, "   ");
    press(tree, "Pronto");
    expect(textOf(tree)).toContain("falta o nome");
    expect(button(tree, "Salvar alterações").props.disabled).toBe(true);
  });

  it("virar sem meta tira o valor e o prazo; voltar antes de salvar recupera os dois", () => {
    const { tree, props } = mount({ goal: GOAL });
    press(tree, "Sem meta");
    press(tree, "Salvar alterações");
    expect(props.onSave).toHaveBeenLastCalledWith({ name: "Viagem", targetAmount: 0, savedAmount: 1250.5, deadline: null });

    press(tree, "Com meta");
    press(tree, "Salvar alterações");
    expect(props.onSave).toHaveBeenLastCalledWith({ name: "Viagem", targetAmount: 5000, savedAmount: 1250.5, deadline: "31/12/2026" });
  });

  it("caixinha sem meta abre em Sem meta, com o valor guardado e sem previsão", () => {
    const { tree, props } = mount({ goal: { ...GOAL, target_amount: 0, deadline: null }, onDelete: jest.fn() });
    expect(textOf(tree)).toContain("Quanto já está guardado");
    expect(textOf(tree)).not.toMatch(/ritmo|projeção|marca na barra/);
    press(tree, "Excluir caixinha");
    expect(props.onDelete).toHaveBeenCalled();

    press(tree, "Com meta");
    expect(button(tree, "Salvar alterações").props.disabled).toBe(true); // falta o valor
  });

  it("já guardado acima da meta é permitido (a meta foi batida)", () => {
    const { tree, props } = mount({ goal: GOAL });
    press(tree, "Valor já guardado: R$ 1.250,50");
    keys(tree, "6", "0", "00", "00");
    press(tree, "Salvar alterações");
    expect(props.onSave).toHaveBeenCalledWith(expect.objectContaining({ savedAmount: 6000, targetAmount: 5000 }));
  });
});
