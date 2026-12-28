import React from "react";
import { Text as RNText, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import MonthBillsScreen from "../app/dashboard/bills";
import { SnackbarContainer } from "../components/dashboard/SnackbarContainer";
import { AttentionCard } from "../components/overview/AttentionCard";
import { DashboardProviders } from "../context/DashboardProviders";
import { useTransactionForm } from "../context/TransactionFormContext";
import { resetDatabase } from "../database/sqlite";
import { createTransaction, getAllTransactions } from "../database/transactions";
import { createTransfer } from "../database/transfers";
import { createSqlJsDatabase } from "../test/sqliteFake";
import { formatCurrency } from "../utils/currency";
import { formatDateToString } from "../utils/dates";

/** Integração das Contas do mês: a tela, o cartão do Início, os providers e o banco de verdade (em memória). */
const mockState: { db: unknown } = { db: null };
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() };

jest.mock("expo-sqlite", () => ({ openDatabaseSync: () => mockState.db }));
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, usePathname: () => "/dashboard" }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("expo-image-picker", () => ({}));
jest.mock("expo-screen-orientation", () => ({
  lockAsync: jest.fn(),
  OrientationLock: { LANDSCAPE: 1, PORTRAIT_UP: 2 },
}));
jest.mock("react-native-reanimated", () => jest.requireActual("../test/reanimatedMock").createReanimatedMock());

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mounted: ReactTestRenderer[] = [];
const flat = (node: unknown): string => [node].flat(Infinity).filter((part) => typeof part !== "object").join("");
const textOf = (tree: ReactTestRenderer) =>
  tree.root
    .findAllByType(RNText)
    .map((node) => flat(node.props.children))
    .join(" | ");

function button(tree: ReactTestRenderer, label: string) {
  const found = tree.root
    .findAllByType(TouchableOpacity)
    .filter(
      (node) =>
        String(node.props.accessibilityLabel ?? "").startsWith(label) ||
        node.findAllByType(RNText).some((t) => flat(t.props.children) === label),
    );
  if (found.length === 0) throw new Error(`botão "${label}" não encontrado\n${textOf(tree)}`);
  return found[found.length - 1];
}
const press = (tree: ReactTestRenderer, label: string) =>
  act(async () => {
    await button(tree, label).props.onPress();
  });
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });

const seen = {} as { form: ReturnType<typeof useTransactionForm> };
function createProbe(target: typeof seen) {
  return function FormProbe() {
    target.form = useTransactionForm();
    return null;
  };
}
const FormProbe = createProbe(seen);

async function mount(node: React.ReactNode) {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(
      <DashboardProviders>
        <FormProbe />
        {node}
      </DashboardProviders>,
    );
  });
  mounted.push(tree);
  await settle();
  return tree;
}

const today = formatDateToString(new Date());
const daysAgo = (days: number) => {
  const date = new Date();
  return formatDateToString(new Date(date.getFullYear(), date.getMonth(), date.getDate() - days));
};
const add = (description: string, amount: number, type: "income" | "expense", paid: boolean) =>
  createTransaction({ description, amount, type, paid, date: today, category: "Casa" });
const money = (value: number, sign?: "+" | "-") => formatCurrency(value, sign ? { forceSign: sign } : undefined);

beforeAll(async () => {
  mockState.db = await createSqlJsDatabase();
});
beforeEach(async () => {
  await resetDatabase();
  jest.clearAllMocks();
});
afterEach(() => {
  act(() => mounted.splice(0).forEach((tree) => tree.unmount()));
});

describe("Contas do mês", () => {
  it("marcar pela bolinha grava no banco e atualiza o que falta; tocar de novo desfaz", async () => {
    await add("Luz", 185.4, "expense", false);
    await add("Salário", 4800, "income", true);
    const tree = await mount(<MonthBillsScreen />);
    expect(textOf(tree)).toContain("Vence hoje");
    expect(textOf(tree)).toContain("Recebido · Casa");

    await press(tree, "Marcar como pago: Luz");
    expect(textOf(tree)).toContain("Pago · Casa");
    expect((await getAllTransactions()).find((t) => t.description === "Luz")?.paid).toBe(1);

    await press(tree, "Desmarcar Luz");
    expect(textOf(tree)).toContain("Vence hoje");
    expect((await getAllTransactions()).find((t) => t.description === "Luz")?.paid).toBe(0);
  });

  it("os filtros separam pendentes de concluídas", async () => {
    await add("Luz", 10, "expense", false);
    await add("Internet", 20, "expense", true);
    const tree = await mount(<MonthBillsScreen />);

    await press(tree, "Pendentes");
    expect(textOf(tree)).toContain("Luz");
    expect(textOf(tree)).not.toContain("Internet");
    await press(tree, "Concluídas");
    expect(textOf(tree)).not.toContain("Luz");
    expect(textOf(tree)).toContain("Internet");
  });

  it("filtra só receitas ou só despesas, junto com Pendentes e também no calendário", async () => {
    await add("Luz", 10, "expense", false);
    await add("Internet", 20, "expense", true);
    await add("Freela", 900, "income", false);
    const tree = await mount(<MonthBillsScreen />);

    await press(tree, "Despesas");
    expect(textOf(tree)).toContain("Luz");
    expect(textOf(tree)).toContain("Internet");
    expect(textOf(tree)).not.toContain("Freela");
    // O resumo do topo continua sendo do mês inteiro.
    expect(textOf(tree)).toContain(money(900));

    await press(tree, "Pendentes");
    expect(textOf(tree)).toContain("Luz");
    expect(textOf(tree)).not.toContain("Internet");

    await press(tree, "Receitas");
    await press(tree, "Calendário");
    expect(textOf(tree)).toContain("Freela");
    expect(textOf(tree)).not.toContain("Luz");
  });

  it("sem nada do tipo escolhido, avisa e oferece voltar para tudo", async () => {
    await add("Luz", 10, "expense", false);
    const tree = await mount(<MonthBillsScreen />);
    await press(tree, "Receitas");
    expect(textOf(tree)).toContain("Nenhuma receita neste mês");
    await press(tree, "Ver tudo");
    expect(textOf(tree)).toContain("Luz");
  });

  it("no calendário, o dia de hoje já vem aberto e Paguei / Desfazer marcam a conta", async () => {
    await add("Luz", 10, "expense", false);
    const tree = await mount(<MonthBillsScreen />);
    await press(tree, "Calendário");

    await press(tree, "Paguei");
    expect((await getAllTransactions())[0].paid).toBe(1);
    await press(tree, "Desfazer");
    expect((await getAllTransactions())[0].paid).toBe(0);
  });

  it("tocar na conta abre o formulário de edição com a marca dela", async () => {
    await add("Luz", 10, "expense", false);
    const tree = await mount(<MonthBillsScreen />);
    await press(tree, "Editar Luz");
    expect(seen.form.isTransactionModalOpen).toBe(true);
    expect(seen.form.transactionTitle).toBe("Luz");
    expect(seen.form.transactionPaid).toBe(false);
  });

  it("transferência entre contas não aparece", async () => {
    await createTransfer({ amount: 50, date: today, fromAccount: "Conta principal", toAccount: "Poupança" });
    const tree = await mount(<MonthBillsScreen />);
    expect(textOf(tree)).toContain("Nenhuma conta neste mês");
  });

  it("trocar de mês pela seta mostra as contas do outro mês", async () => {
    await add("Luz", 10, "expense", false);
    const tree = await mount(<MonthBillsScreen />);
    await press(tree, "Mês anterior");
    await settle();
    expect(textOf(tree)).not.toContain("Luz");
    await press(tree, "Próximo mês");
    await settle();
    expect(textOf(tree)).toContain("Luz");
  });
});

describe("Precisa de atenção, no Início", () => {
  const mountCard = () =>
    mount(
      <>
        <AttentionCard alerts={[]} />
        <SnackbarContainer />
      </>,
    );
  const paidOf = async (name: string) => (await getAllTransactions()).find((t) => t.description === name)?.paid;

  it("Paguei marca na hora e tira da lista; Desfazer traz de volta", async () => {
    await add("Luz", 185.4, "expense", false);
    const tree = await mountCard();
    expect(textOf(tree)).toContain(`Vence hoje · ${money(185.4)}`);

    await press(tree, "Paguei");
    expect(await paidOf("Luz")).toBe(1);
    expect(textOf(tree)).toContain("Tudo em dia por aqui.");
    expect(textOf(tree)).toContain("“Luz” marcada como paga");

    await press(tree, "Desfazer");
    expect(await paidOf("Luz")).toBe(0);
    expect(textOf(tree)).toContain("Vence hoje");
    expect(textOf(tree)).not.toContain("marcada como paga");
  });

  it("receita que entra hoje tem Recebi", async () => {
    await add("Freela", 900, "income", false);
    const tree = await mountCard();
    await press(tree, "Recebi");
    expect(await paidOf("Freela")).toBe(1);
    expect(textOf(tree)).toContain("“Freela” marcada como recebida");
  });

  it("conta atrasada de outro mês continua aparecendo e pode ser marcada", async () => {
    await createTransaction({ description: "Internet", amount: 110, type: "expense", paid: false, date: daysAgo(40), category: "Casa" });
    const tree = await mountCard();
    expect(textOf(tree)).toContain("Atrasada há 40 dias");
    await press(tree, "Paguei");
    expect(await paidOf("Internet")).toBe(1);
    expect(textOf(tree)).toContain("Tudo em dia por aqui.");
  });

  it("com mais de quatro, as outras ficam no Ver mais", async () => {
    for (const name of ["Um", "Dois", "Três", "Quatro", "Cinco", "Seis"]) await add(name, 10, "expense", false);
    const tree = await mountCard();
    expect(textOf(tree)).toContain("6 itens");
    expect(textOf(tree)).not.toContain("Cinco");
    await press(tree, "Ver mais 2");
    expect(textOf(tree)).toContain("Seis");
    await press(tree, "Ver menos");
    expect(textOf(tree)).not.toContain("Seis");
  });

  it("transferência não vira pendência", async () => {
    await createTransfer({ amount: 50, date: today, fromAccount: "Conta principal", toAccount: "Poupança" });
    expect(textOf(await mountCard())).toContain("Tudo em dia por aqui.");
  });

  it("o rodapé mostra o que falta no mês e abre a tela", async () => {
    await add("Luz", 185.4, "expense", false);
    await add("Freela", 900, "income", false);
    const tree = await mountCard();
    expect(textOf(tree)).toContain(`Falta pagar ${money(185.4)} · Falta entrar ${money(900)}`);
    await press(tree, "Contas do mês");
    expect(mockRouter.push).toHaveBeenCalledWith("/dashboard/bills");
  });

  it("com tudo marcado, diz que está em dia", async () => {
    await add("Luz", 10, "expense", true);
    const tree = await mountCard();
    expect(textOf(tree)).toContain("Tudo pago e recebido neste mês");
  });
});
