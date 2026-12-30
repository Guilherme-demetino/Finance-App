import React from "react";
import { Text as RNText, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import type { DebtRow } from "../../types";
import { DebtsList } from "./DebtsList";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../database/accounts", () => ({ DEFAULT_ACCOUNT_NAME: "Conta principal", createAccount: jest.fn() }));
jest.mock("../../hooks/useAccounts", () => ({
  useAccounts: () => ({
    options: [
      { id: null, name: "Conta principal", color: "#111111" },
      { id: 2, name: "Poupança", color: "#222222" },
    ],
    refresh: jest.fn(),
  }),
}));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const debt = (over: Partial<DebtRow> = {}): DebtRow => ({
  id: 1,
  person: "Bia",
  amount: 150,
  type: "lent",
  description: null,
  date: "01/12/2026",
  status: "pending",
  settled_date: null,
  due_date: null,
  paid_amount: 50,
  ...over,
});

let tree: ReactTestRenderer;
afterEach(() => act(() => tree.unmount()));

type Props = React.ComponentProps<typeof DebtsList>;
function mount(over: Partial<Props> = {}) {
  const props: Props = {
    pendingDebts: [debt()],
    settledDebts: [],
    totalToReceive: 100,
    totalToPay: 0,
    isLoading: false,
    onOpenAddDebt: jest.fn(),
    onDeleteDebt: jest.fn(),
    resolveAccount: async () => "Conta principal",
    onPay: jest.fn(),
    onTypeAmount: jest.fn(),
    onRemind: jest.fn(),
    onEdit: jest.fn(),
    today: "27/12/2026",
    ...over,
  };
  act(() => void (tree = create(<DebtsList {...props} />)));
  return props;
}
const flat = (node: unknown): string => [node].flat(Infinity).filter((part) => typeof part === "string").join("");
const texts = () => tree.root.findAllByType(RNText).map((node) => flat(node.props.children));
const find = (label: string) =>
  tree.root
    .findAllByType(TouchableOpacity)
    .filter((node) => node.props.accessibilityLabel === label || (!node.props.accessibilityLabel && node.findAllByType(RNText).some((t) => flat(t.props.children) === label)));
const press = async (label: string) => {
  const found = find(label);
  if (found.length === 0) throw new Error(`botão "${label}" não encontrado`);
  await act(async () => found[found.length - 1].props.onPress());
};

it("mostra quem deve, o que falta e o que já entrou", () => {
  mount();
  expect(texts()).toEqual(expect.arrayContaining(["Bia te deve", "Sem data · desde 01/12", "R$ 50 de R$ 150 recebidos"]));
  expect(texts().filter((text) => text === "R$ 100")).toHaveLength(2); // o total e o cartão
});

it("Recebi abre no cartão: tudo e metade registram na conta sugerida, e fecham o painel", async () => {
  const { onPay } = mount({ resolveAccount: async () => "Poupança" });
  await press("Recebi de Bia");
  await press("Metade R$ 50");
  expect(onPay).toHaveBeenLastCalledWith(debt(), "Poupança", 50);
  expect(find("Tudo R$ 100")).toHaveLength(0);

  await press("Recebi de Bia");
  await press("Tudo R$ 100");
  expect(onPay).toHaveBeenLastCalledWith(debt(), "Poupança", 100);
});

it("parcelada: oferece a parcela da vez no lugar da metade; na última volta a metade", async () => {
  const trip = debt({ amount: 300, due_date: "10/12/2026", installments: 3, paid_amount: 100 });
  const { onPay } = mount({ pendingDebts: [trip] });
  expect(texts()).toEqual(expect.arrayContaining(["Parcela 2 de 3 · Até 10/01/2027", "R$ 100 de R$ 300 recebidos · 1 de 3 parcelas"]));
  await press("Recebi de Bia");
  expect(find("Metade R$ 100")).toHaveLength(0);
  await press("Parcela R$ 100");
  expect(onPay).toHaveBeenLastCalledWith(trip, "Conta principal", 100);

  act(() => tree.unmount());
  mount({ pendingDebts: [{ ...trip, paid_amount: 200 }] });
  await press("Recebi de Bia");
  expect(find("Metade R$ 50")).not.toHaveLength(0);
});

it("dá para trocar a conta, também para outro valor; fechar não registra", async () => {
  const { onPay, onTypeAmount } = mount();
  await press("Recebi de Bia");
  await press("Trocar a conta, Conta principal");
  await press("Poupança");
  await press("Outro valor");
  expect(onTypeAmount).toHaveBeenCalledWith(debt(), "Poupança");

  await press("Recebi de Bia");
  await press("Fechar pagamento");
  expect(find("Recebi de Bia")).not.toHaveLength(0);
  expect(onPay).not.toHaveBeenCalled();
});

it("o ⋯ edita e exclui (com confirmação); Lembrar só para quem te deve", async () => {
  const mine = debt({ id: 2, person: "Caio", type: "borrowed" });
  const { onEdit, onDeleteDebt, onRemind } = mount({ pendingDebts: [debt(), mine] });
  await press("Mais opções de Bia");
  await press("Editar dívida de Bia");
  expect(onEdit).toHaveBeenCalledWith(debt());
  await press("Excluir dívida de Bia");
  expect(onDeleteDebt).not.toHaveBeenCalled();
  await press("Excluir");
  expect(onDeleteDebt).toHaveBeenCalledWith(1);

  await press("Lembrar Bia");
  expect(onRemind).toHaveBeenCalledWith(debt());
  expect(find("Lembrar Caio")).toHaveLength(0);
  expect(find("Paguei a Caio")).not.toHaveLength(0);
});

it("as abas filtram, e as atrasadas vêm primeiro", async () => {
  mount({
    pendingDebts: [debt(), debt({ id: 2, person: "Caio", type: "borrowed" }), debt({ id: 3, person: "Léo", due_date: "24/12/2026" })],
  });
  const names = () => texts().filter((text) => /te deve$|^Você deve a/.test(text));
  expect(names()).toEqual(["Léo te deve", "Você deve a Caio", "Bia te deve"]);
  expect(texts()).toContain("1 atrasada");
  await press("Eu devo");
  expect(names()).toEqual(["Você deve a Caio"]);
  await press("Me devem");
  expect(names()).toEqual(["Léo te deve", "Bia te deve"]);
});

it("quitadas ficam escondidas até tocar no link", async () => {
  mount({ pendingDebts: [], settledDebts: [debt({ status: "settled", settled_date: "20/12/2026" })] });
  expect(texts()).toContain("Nenhuma dívida pendente");
  expect(texts()).not.toContain("Recebida em 20/12/2026");
  await press("Ver quitadas (1)");
  expect(texts()).toContain("Recebida em 20/12/2026");
});
