import React from "react";
import { Text as RNText, TextInput, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import type { CategoryBudgetItem } from "../../hooks/budget/useCategoryBudgets";
import { CategoryBudgetsCard } from "./CategoryBudgetsCard";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
// O formulário de categoria tem o banco por trás e testes próprios.
jest.mock("../forms/CategoryModal", () => ({ CategoryModal: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mounted: ReactTestRenderer[] = [];

afterEach(() => {
  act(() => {
    mounted.splice(0).forEach((t) => t.unmount());
  });
});

const item = (over: Partial<CategoryBudgetItem> = {}): CategoryBudgetItem => ({
  id: 1,
  category: "Alimentação",
  color: "#F97316",
  spent: 300,
  goal: 500,
  repeatMonthly: false,
  ...over,
});

type Props = React.ComponentProps<typeof CategoryBudgetsCard>;

function mount(items: CategoryBudgetItem[], over: Partial<Props> = {}) {
  const props: Props = {
    items,
    budget: null,
    isLoading: false,
    onSaveGoal: jest.fn(),
    onRemoveGoal: jest.fn(),
    onCover: jest.fn(),
    onCategoryCreated: jest.fn(),
    onDeleteCategory: jest.fn(),
    ...over,
  };
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<CategoryBudgetsCard {...props} />);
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

const byLabel = (tree: ReactTestRenderer, label: string) => tree.root.findAllByType(TouchableOpacity).find((node) => node.props.accessibilityLabel === label);

function byText(tree: ReactTestRenderer, label: string) {
  const matches = tree.root
    .findAllByType(TouchableOpacity)
    .filter((node) => node.findAllByType(RNText).some((t) => flat(t.props.children) === label));
  if (matches.length === 0) throw new Error(`botão "${label}" não encontrado`);
  return matches[matches.length - 1];
}

const input = (tree: ReactTestRenderer, category: string) => {
  const found = tree.root.findAllByType(TextInput).find((node) => node.props.accessibilityLabel === `Valor da meta de ${category}`);
  if (!found) throw new Error(`campo da meta de ${category} não encontrado`);
  return found;
};

const openRow = (tree: ReactTestRenderer, category: string) => act(() => byLabel(tree, `Editar meta de ${category}`)?.props.onPress());
/** Abre a linha e, se a categoria já tem meta, toca no valor para digitar. */
const edit = (tree: ReactTestRenderer, category: string) => {
  openRow(tree, category);
  const amount = tree.root.findAllByType(TouchableOpacity).find((node) => node.props.accessibilityLabel?.startsWith(`Digitar a meta de ${category}`));
  if (amount) act(() => amount.props.onPress());
};
const type = (tree: ReactTestRenderer, category: string, digits: string) => act(() => input(tree, category).props.onChangeText(digits));

describe("cartão Metas por Categoria: editar", () => {
  it("toda linha abre o ajuste, e só dá para excluir as categorias que existem na tabela", () => {
    const { tree } = mount([item(), item({ id: 2, category: "Lazer", goal: null }), item({ id: null, category: "Outros", goal: null })]);

    act(() => byLabel(tree, "Ver as categorias sem meta")?.props.onPress());
    for (const name of ["Alimentação", "Lazer", "Outros"]) expect(byLabel(tree, `Editar meta de ${name}`)).toBeDefined();
    edit(tree, "Alimentação");
    expect(byLabel(tree, "Excluir categoria Alimentação")).toBeDefined();
    edit(tree, "Outros");
    expect(byLabel(tree, "Excluir categoria Outros")).toBeUndefined(); // id nulo: não dá para excluir
  });

  it("Editar abre o campo já preenchido com a meta atual, e a linha passa a fechar", () => {
    const { tree } = mount([item()]);

    edit(tree, "Alimentação");

    expect(input(tree, "Alimentação").props.value).toBe("500,00");
    expect(byLabel(tree, "Fechar a edição da meta de Alimentação")).toBeDefined();
  });

  it("categoria sem meta abre o campo vazio", () => {
    const { tree } = mount([item({ goal: null })]);

    edit(tree, "Alimentação");

    expect(input(tree, "Alimentação").props.value).toBe("");
    expect(textOf(tree)).not.toContain("Remover meta"); // não há meta para remover
  });

  it("salva o novo valor em reais e fecha o editor", () => {
    const { tree, props } = mount([item({ repeatMonthly: false })]);
    edit(tree, "Alimentação");
    type(tree, "Alimentação", "125050");

    act(() => byLabel(tree, "Salvar meta de Alimentação")?.props.onPress());

    expect(props.onSaveGoal).toHaveBeenCalledWith("Alimentação", 1250.5, false);
    expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
  });

  it("Fechar sai sem salvar", () => {
    const { tree, props } = mount([item()]);
    edit(tree, "Alimentação");
    type(tree, "Alimentação", "999900");

    act(() => byLabel(tree, "Fechar a edição da meta de Alimentação")?.props.onPress());

    expect(props.onSaveGoal).not.toHaveBeenCalled();
    expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
  });

  it("salvar vazio ou zero avisa e mantém o editor aberto (antes fechava em silêncio)", () => {
    const { tree, props } = mount([item()]);
    edit(tree, "Alimentação");
    type(tree, "Alimentação", "");

    act(() => byLabel(tree, "Salvar meta de Alimentação")?.props.onPress());

    expect(props.onSaveGoal).not.toHaveBeenCalled();
    expect(textOf(tree)).toContain('Digite um valor maior que zero, ou use "Remover meta".');
    expect(input(tree, "Alimentação")).toBeDefined();

    // Ao digitar de novo o aviso some.
    type(tree, "Alimentação", "100");
    expect(textOf(tree)).not.toContain("Digite um valor maior que zero");
  });

  it("categoria sem meta e valor vazio: pede o valor", () => {
    const { tree } = mount([item({ goal: null })]);
    edit(tree, "Alimentação");

    act(() => byLabel(tree, "Salvar meta de Alimentação")?.props.onPress());

    expect(textOf(tree)).toContain("Digite o valor da meta.");
  });

  it("a linha sem meta mostra o gasto e convida a definir", () => {
    const { tree } = mount([item({ goal: null, spent: 40 })]);

    expect(textOf(tree)).toContain("R$ 40 gastos, sem meta");
    act(() => byText(tree, "Definir meta").props.onPress());

    expect(input(tree, "Alimentação")).toBeDefined();
  });

  it("abrir a edição de outra categoria fecha a anterior", () => {
    const { tree } = mount([item(), item({ id: 2, category: "Lazer", goal: 200 })]);

    edit(tree, "Alimentação");
    edit(tree, "Lazer");

    expect(tree.root.findAllByType(TextInput)).toHaveLength(1);
    expect(input(tree, "Lazer").props.value).toBe("200,00");
  });
});

describe("cartão Metas por Categoria: repetir todo mês", () => {
  const checkbox = (tree: ReactTestRenderer, category: string) => byLabel(tree, `Repetir a meta de ${category} todo mês`);

  it("categoria sem meta ainda: o padrão é repetir", () => {
    const { tree, props } = mount([item({ goal: null, repeatMonthly: false })]);
    edit(tree, "Alimentação");

    expect(checkbox(tree, "Alimentação")?.props.accessibilityState).toEqual({ checked: true });

    type(tree, "Alimentação", "50000");
    act(() => byLabel(tree, "Salvar meta de Alimentação")?.props.onPress());

    expect(props.onSaveGoal).toHaveBeenCalledWith("Alimentação", 500, true);
  });

  it("categoria com meta que já repete: abre marcado, e desmarcar salva sem repetir", () => {
    const { tree, props } = mount([item({ goal: 500, repeatMonthly: true })]);
    edit(tree, "Alimentação");
    expect(checkbox(tree, "Alimentação")?.props.accessibilityState).toEqual({ checked: true });

    act(() => checkbox(tree, "Alimentação")?.props.onPress());
    expect(checkbox(tree, "Alimentação")?.props.accessibilityState).toEqual({ checked: false });

    act(() => byLabel(tree, "Salvar meta de Alimentação")?.props.onPress());

    expect(props.onSaveGoal).toHaveBeenCalledWith("Alimentação", 500, false);
  });

  it("categoria com meta que não repete: abre desmarcado, e marcar salva repetindo", () => {
    const { tree, props } = mount([item({ goal: 500, repeatMonthly: false })]);
    edit(tree, "Alimentação");

    act(() => checkbox(tree, "Alimentação")?.props.onPress());
    act(() => byLabel(tree, "Salvar meta de Alimentação")?.props.onPress());

    expect(props.onSaveGoal).toHaveBeenCalledWith("Alimentação", 500, true);
  });

  it("sem digitar, a chave salva na hora", () => {
    const { tree, props } = mount([item({ goal: 500, repeatMonthly: true })]);
    openRow(tree, "Alimentação");

    act(() => checkbox(tree, "Alimentação")?.props.onPress());

    expect(props.onSaveGoal).toHaveBeenCalledWith("Alimentação", 500, false);
  });
});

describe("cartão Metas por Categoria: remover meta", () => {
  it("'Remover meta' pede confirmação e só então remove a meta daquela categoria", () => {
    const { tree, props } = mount([item(), item({ id: 2, category: "Lazer", goal: 200 })]);
    edit(tree, "Alimentação");

    act(() => byLabel(tree, "Remover meta de Alimentação")?.props.onPress());
    expect(props.onRemoveGoal).not.toHaveBeenCalled();
    expect(textOf(tree)).toContain('Remover a meta de "Alimentação"?');

    act(() => byText(tree, "Remover").props.onPress());

    expect(props.onRemoveGoal).toHaveBeenCalledTimes(1);
    expect(props.onRemoveGoal).toHaveBeenCalledWith("Alimentação");
    expect(tree.root.findAllByType(TextInput)).toHaveLength(0); // o editor fecha
  });

  it("cancelar a confirmação não remove nada e mantém o editor", () => {
    const { tree, props } = mount([item()]);
    edit(tree, "Alimentação");
    act(() => byLabel(tree, "Remover meta de Alimentação")?.props.onPress());

    act(() => byText(tree, "Cancelar").props.onPress());

    expect(props.onRemoveGoal).not.toHaveBeenCalled();
    expect(input(tree, "Alimentação")).toBeDefined();
  });
});

describe("cartão Metas por Categoria: o resto continua igual", () => {
  it("mostra o gasto contra a meta e quanto falta", () => {
    const { tree } = mount([item({ spent: 300, goal: 500 })]);
    const text = textOf(tree);

    expect(text).toContain("R$ 300 de R$ 500");
    expect(text).toContain("60%");
    expect(text).toContain("Resta R$ 200");
  });

  it("acima da meta mostra quanto passou", () => {
    expect(textOf(mount([item({ spent: 620, goal: 500 })]).tree)).toContain("Passou R$ 120");
  });

  it("excluir categoria continua pedindo confirmação", () => {
    const { tree, props } = mount([item()]);
    edit(tree, "Alimentação");

    act(() => byLabel(tree, "Excluir categoria Alimentação")?.props.onPress());
    expect(props.onDeleteCategory).not.toHaveBeenCalled();
    act(() => byText(tree, "Excluir").props.onPress());

    expect(props.onDeleteCategory).toHaveBeenCalledWith(1);
  });

  it("sem categorias, explica", () => {
    expect(textOf(mount([]).tree)).toContain("Crie categorias de despesa para poder definir metas.");
  });
});

describe("cartão Categorias: ordem, sem meta e o que sobra", () => {
  const names = (tree: ReactTestRenderer) =>
    tree.root
      .findAllByType(TouchableOpacity)
      .map((node) => /^Editar meta de (.+)$/.exec(node.props.accessibilityLabel ?? "")?.[1])
      .filter(Boolean);
  const items = [
    item({ id: 1, category: "Transporte", spent: 320, goal: 500 }),
    item({ id: 2, category: "Restaurante", spent: 410, goal: 350 }),
    item({ id: 3, category: "Mercado", spent: 1380, goal: 1500 }),
    item({ id: 4, category: "Pets", spent: 100, goal: null }),
    item({ id: 5, category: "Presentes", spent: 200, goal: null }),
    item({ id: 6, category: "Lazer", spent: 0, goal: null }),
  ];

  it("a mais perto do limite vem primeiro, e as sem meta ficam atrás do Ver", () => {
    const { tree } = mount(items);

    expect(names(tree)).toEqual(["Restaurante", "Mercado", "Transporte"]);
    expect(textOf(tree)).toContain("R$ 300 em 2 categorias");

    act(() => byLabel(tree, "Ver as categorias sem meta")?.props.onPress());
    expect(names(tree)).toEqual(["Restaurante", "Mercado", "Transporte", "Presentes", "Pets", "Lazer"]);

    act(() => byLabel(tree, "Esconder as categorias sem meta")?.props.onPress());
    expect(names(tree)).toHaveLength(3);
  });

  it("diz quanto do total ficou fora das metas, e avisa quando elas passam dele", () => {
    expect(textOf(mount(items, { budget: 3000 }).tree)).toContain("R$ 650 livres");
    expect(textOf(mount(items, { budget: 2000 }).tree)).toContain("Metas passam R$ 350");
    expect(textOf(mount(items, { budget: null }).tree)).not.toContain("livres");
  });
});

describe("ajuste na própria linha", () => {
  const items = [
    item({ id: 1, category: "Restaurante", spent: 410, goal: 350, average: 380, repeatMonthly: true }),
    item({ id: 2, category: "Mercado", spent: 1380, goal: 1500 }),
    item({ id: 3, category: "Lazer", spent: 190, goal: 500 }),
  ];
  const tap = (tree: ReactTestRenderer, label: string) => {
    const button = byLabel(tree, label);
    if (!button) throw new Error(`botão "${label}" não encontrado`);
    act(() => button.props.onPress());
  };

  it("− e + mudam de R$ 50 em R$ 50, somando toques seguidos, e guardam a repetição", () => {
    const { tree, props } = mount(items);
    openRow(tree, "Restaurante");

    tap(tree, "Aumentar a meta de Restaurante em R$ 50");
    tap(tree, "Aumentar a meta de Restaurante em R$ 50");
    tap(tree, "Diminuir a meta de Restaurante em R$ 50");

    expect((props.onSaveGoal as jest.Mock).mock.calls).toEqual([
      ["Restaurante", 400, true],
      ["Restaurante", 450, true],
      ["Restaurante", 400, true],
    ]);
  });

  it("a meta não desce a zero", () => {
    const { tree, props } = mount([item({ goal: 50 })]);
    openRow(tree, "Alimentação");
    tap(tree, "Diminuir a meta de Alimentação em R$ 50");
    expect(props.onSaveGoal).not.toHaveBeenCalled();
  });

  it("usa a média dos 3 meses, e sem média não oferece", () => {
    const { tree, props } = mount(items);
    openRow(tree, "Restaurante");
    tap(tree, "Usar a média dos últimos 3 meses em Restaurante, R$ 380");
    expect(props.onSaveGoal).toHaveBeenCalledWith("Restaurante", 380, true);

    openRow(tree, "Mercado");
    expect(textOf(tree)).not.toContain("Média");
  });

  it("a linha não muda de lugar enquanto o ajuste está aberto", () => {
    const { tree, props } = mount(items);
    openRow(tree, "Restaurante");
    const changed = items.map((row) => (row.category === "Restaurante" ? { ...row, goal: 5000 } : row));
    act(() => tree.update(<CategoryBudgetsCard {...props} items={changed} />));

    const order = () => textOf(tree).match(/Restaurante|Mercado|Lazer/g);
    expect(order()?.[0]).toBe("Restaurante");
    tap(tree, "Fechar a edição da meta de Restaurante");
    expect(order()).toEqual(["Mercado", "Lazer", "Restaurante"]);
  });

  it("quem passou oferece cobrir com quem mais sobra; quem não passou, não", () => {
    const { tree, props } = mount(items);
    openRow(tree, "Mercado");
    expect(textOf(tree)).not.toContain("Cobrir com");

    openRow(tree, "Restaurante");
    tap(tree, "Cobrir R$ 60 de Restaurante com Lazer, só este mês");
    expect(props.onCover).toHaveBeenCalledWith(items[0], { donor: items[2], amount: 60 });
  });
});
