import React from "react";
import { Text as RNText, TextInput, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import AnalysisScreen from "../app/dashboard/analysis";
import DashboardHomeScreen from "../app/dashboard/index";
import { DashboardHeader } from "../components/dashboard/DashboardHeader";
import { DashboardProviders } from "../context/DashboardProviders";
import { usePeriod } from "../context/PeriodContext";
import { useTransactionForm } from "../context/TransactionFormContext";
import { createAccount } from "../database/accounts";
import { createDebt } from "../database/debts";
import { resetDatabase } from "../database/sqlite";
import { createTransaction, getAllTransactions } from "../database/transactions";
import { createSqlJsDatabase } from "../test/sqliteFake";
import { addMonthsToDateString, formatDateToString, MONTH_NAMES } from "../utils/dates";

/** Integração dos atalhos: setas de mês e "Hoje" no cabeçalho, avisos e transferência no Início, com o banco em memória. */
const mockState: { db: unknown } = { db: null };
const mockRouter = { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() };

jest.mock("expo-sqlite", () => ({ openDatabaseSync: () => mockState.db }));
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("expo-image-picker", () => ({}));
jest.mock("react-native-reanimated", () => ({
  ...jest.requireActual("../test/reanimatedMock").createReanimatedMock(),
  // O cabeçalho anima a borda conforme a rolagem; aqui não importa.
  useAnimatedStyle: () => ({}),
  interpolateColor: () => "transparent",
}));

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

const seen = {} as { period: ReturnType<typeof usePeriod>; form: ReturnType<typeof useTransactionForm> };
function createProbe(target: typeof seen) {
  return function PeriodProbe() {
    target.period = usePeriod();
    target.form = useTransactionForm();
    return null;
  };
}
const PeriodProbe = createProbe(seen);

async function mount(node: React.ReactNode) {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(
      <DashboardProviders>
        <PeriodProbe />
        {node}
      </DashboardProviders>,
    );
  });
  mounted.push(tree);
  await settle();
  return tree;
}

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

const shown = () => `${seen.period.selectedMonth} ${seen.period.selectedYear}`;
const monthOf = (date: Date) => `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;

describe("cabeçalho", () => {
  it("as setas trocam o mês e o Hoje, que só aparece fora do mês atual, volta para ele", async () => {
    const today = new Date();
    const tree = await mount(<DashboardHeader onOpenMenu={jest.fn()} />);
    expect(shown()).toBe(monthOf(today));
    expect(textOf(tree)).not.toContain("Hoje");

    await press(tree, "Próximo mês");
    expect(shown()).toBe(monthOf(new Date(today.getFullYear(), today.getMonth() + 1, 1)));
    await press(tree, "Voltar para o mês atual");
    expect(shown()).toBe(monthOf(today));
    await press(tree, "Mês anterior");
    expect(shown()).toBe(monthOf(new Date(today.getFullYear(), today.getMonth() - 1, 1)));
  });

  it("no fim da lista de anos a seta desliga", async () => {
    const tree = await mount(<DashboardHeader onOpenMenu={jest.fn()} />);
    await act(async () => {
      seen.period.setSelectedMonth("Dezembro");
      seen.period.setSelectedYear("2028");
    });
    expect(button(tree, "Próximo mês").props.disabled).toBe(true);
    expect(button(tree, "Mês anterior").props.disabled).toBe(false);
  });
});

describe("Análises", () => {
  it("reúne os cartões de detalhe e volta para o Início", async () => {
    const tree = await mount(<AnalysisScreen />);
    for (const title of ["Análises", "Saúde financeira", "Previsão do mês", "Comparativo mensal"]) {
      expect(textOf(tree)).toContain(title);
    }
    await press(tree, "Voltar");
    expect(mockRouter.replace).toHaveBeenCalledWith("/dashboard");
  });
});

describe("Início", () => {
  it("cada ação rápida abre o formulário no tipo certo; Recibo pede a câmera", async () => {
    const tree = await mount(<DashboardHomeScreen />);
    expect(textOf(tree)).toContain("Receita | Despesa | Transferir | Recibo");
    await press(tree, "Nova receita");
    expect(seen.form.isTransactionModalOpen).toBe(true);
    expect(seen.form.transactionType).toBe("income");
    expect(seen.form.isQuickForm).toBe(true);
    expect(seen.form.transactionCategory).toBe("");
    expect(seen.form.scanOnOpen).toBe(false);

    await press(tree, "Nova despesa");
    expect(seen.form.transactionType).toBe("expense");

    await press(tree, "Fotografar recibo");
    expect(seen.form.scanOnOpen).toBe(true);
    expect(seen.form.isQuickForm).toBe(false);
    expect(seen.form.transactionType).toBe("expense");
    expect(seen.form.transactionCategory).toBe("Alimentação");
  });

  it("tocar no aviso de uma dívida que vence hoje abre a aba Dívidas", async () => {
    const today = formatDateToString(new Date());
    await createDebt({ person: "João", amount: 50, type: "borrowed", description: null, date: today, dueDate: today });
    const tree = await mount(<DashboardHomeScreen />);
    await press(tree, "Pagar João");
    expect(mockRouter.navigate).toHaveBeenCalledWith("/dashboard/debts");
  });

  it("o resumo mostra os números do mês e abre as análises", async () => {
    const today = formatDateToString(new Date());
    await createTransaction({ description: "Salário", amount: 1000, type: "income", date: today, category: "Salário" });
    await createTransaction({ description: "Feira", amount: 300, type: "expense", date: today, category: "Mercado" });
    await createTransaction({ description: "Feira antiga", amount: 200, type: "expense", date: addMonthsToDateString(today, -1), category: "Mercado" });
    const tree = await mount(<DashboardHomeScreen />);

    expect(textOf(tree)).toContain("Previsão do mês | R$ 700,00");
    expect(textOf(tree)).toMatch(/Saúde financeira \| \d+\/100/);
    expect(textOf(tree)).toContain("+50,0% | gastou mais");
    await press(tree, "Ver análises");
    expect(mockRouter.push).toHaveBeenCalledWith("/dashboard/analysis");

    // Fora do mês atual não há previsão: o bloco vira o maior gasto.
    await press(tree, "Saúde financeira");
    await act(async () => {
      const previous = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1);
      seen.period.setSelectedMonth(MONTH_NAMES[previous.getMonth()]);
      seen.period.setSelectedYear(String(previous.getFullYear()));
    });
    await settle();
    expect(textOf(tree)).toContain("Maior gasto | Mercado | R$ 200,00 no mês");
  });

  it("sem dados, o resumo não inventa número", async () => {
    const tree = await mount(<DashboardHomeScreen />);
    expect(textOf(tree)).toContain("nada para comparar");
    expect(textOf(tree)).toContain("toque para cadastrar");
    expect(textOf(tree)).not.toContain("Últimos lançamentos");
  });

  it("tocar num dos últimos lançamentos abre a edição", async () => {
    await createTransaction({ description: "Feira", amount: 300, type: "expense", date: formatDateToString(new Date()), category: "Mercado" });
    const tree = await mount(<DashboardHomeScreen />);
    expect(textOf(tree)).toContain("Hoje · Mercado");
    await press(tree, "Editar Feira");
    expect(seen.form.isTransactionModalOpen).toBe(true);
    expect(seen.form.transactionTitle).toBe("Feira");
  });

  it("transferir pelo Início grava as duas pontas e atualiza o saldo por conta", async () => {
    await createAccount("Carteira", "#111111");
    const tree = await mount(<DashboardHomeScreen />);
    await press(tree, "Transferir entre contas");
    const amount = tree.root.findAllByType(TextInput).find((node) => node.props.placeholder === "0,00")!;
    act(() => amount.props.onChangeText("5000"));
    const chips = (label: string) =>
      tree.root.findAllByType(TouchableOpacity).filter((node) => node.findAllByType(RNText).some((t) => flat(t.props.children) === label));
    // A mesma conta aparece em "De" e em "Para", nessa ordem.
    await act(async () => chips("Conta principal")[0].props.onPress());
    await act(async () => chips("Carteira")[1].props.onPress());
    await act(async () => {
      const buttons = chips("Transferir");
      await buttons[buttons.length - 1].props.onPress();
    });
    await settle();

    expect(await getAllTransactions()).toHaveLength(2);
    expect(textOf(tree)).not.toContain("Transferir entre contas");
    expect(textOf(tree)).toContain("- R$ 50,00");
  });
});
