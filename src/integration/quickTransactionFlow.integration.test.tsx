import React from "react";
import { BackHandler, Text as RNText, TextInput, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { QuickTransactionContainer } from "../components/dashboard/QuickTransactionContainer";
import { TransactionModalContainer } from "../components/dashboard/TransactionModalContainer";
import { DashboardProviders } from "../context/DashboardProviders";
import { useTransactionActions, useTransactionForm } from "../context/TransactionFormContext";
import { createCategory } from "../database/categories";
import { resetDatabase } from "../database/sqlite";
import { createTransaction, getAllTransactions } from "../database/transactions";
import { createSqlJsDatabase } from "../test/sqliteFake";
import { addMonthsToDateString, formatDateToString } from "../utils/dates";

/** Integração do lançamento rápido: do toque no teclado até o banco em memória. */
const mockState: { db: unknown } = { db: null };
jest.mock("expo-sqlite", () => ({ openDatabaseSync: () => mockState.db }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("expo-image-picker", () => ({}));
jest.mock("expo-mlkit-ocr", () => ({}));
jest.mock("react-native-reanimated", () => jest.requireActual("../test/reanimatedMock").createReanimatedMock());

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Seen = { form: ReturnType<typeof useTransactionForm>; actions: ReturnType<typeof useTransactionActions> };
const seen = {} as Seen;
function createProbe(target: Seen) {
  return function Probe() {
    target.form = useTransactionForm();
    target.actions = useTransactionActions();
    return null;
  };
}
const Probe = createProbe(seen);

let tree: ReactTestRenderer;
const flat = (node: unknown): string => [node].flat(Infinity).filter((part) => typeof part !== "object").join("");
const text = () => tree.root.findAllByType(RNText).map((node) => flat(node.props.children)).join(" | ");
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });

function button(label: string) {
  const found = tree.root
    .findAllByType(TouchableOpacity)
    .filter(
      (node) =>
        node.props.accessibilityLabel === label || node.findAllByType(RNText).some((t) => flat(t.props.children) === label),
    );
  if (found.length === 0) throw new Error(`botão "${label}" não encontrado\n${text()}`);
  return found[found.length - 1];
}
async function press(...labels: string[]) {
  for (const label of labels) {
    const target = button(label);
    await act(async () => {
      await target.props.onPress();
    });
  }
}
async function open(shortcut: "income" | "expense" = "expense") {
  await act(async () => {
    tree = create(
      <DashboardProviders>
        <Probe />
        <QuickTransactionContainer />
        <TransactionModalContainer />
      </DashboardProviders>,
    );
  });
  await settle();
  await act(async () => seen.actions.openFromShortcut(shortcut));
  await settle();
}

const today = () => formatDateToString(new Date());

beforeAll(async () => {
  mockState.db = await createSqlJsDatabase();
});
beforeEach(() => resetDatabase());
afterEach(() => act(() => tree.unmount()));

it("valor, categoria e Salvar: grava com o nome da categoria", async () => {
  await open();
  expect(button("Salvar").props.disabled).toBe(true);
  await press("8", "7", "3", "0");
  expect(text()).toContain("Escolha a categoria");
  expect(button("Salvar").props.disabled).toBe(true);

  await press("Transporte");
  expect(text()).toContain("Vai aparecer como “Transporte”");
  await press("Salvar R$ 87,30");
  await settle();

  expect(await getAllTransactions()).toMatchObject([
    { description: "Transporte", category_id: "Transporte", amount: 87.3, type: "expense", date: today(), paid: 1 },
  ]);
  expect(seen.form.isTransactionModalOpen).toBe(false);
});

it("dois toques seguidos em Salvar lançam uma vez só", async () => {
  await open();
  await press("5", "00", "Lazer");
  const save = button("Salvar R$ 5,00").props.onPress;
  await act(async () => {
    await Promise.all([save(), save()]);
  });
  await settle();
  expect(await getAllTransactions()).toHaveLength(1);
});

it("as mais usadas aparecem na frente e “Outras…” mostra o resto", async () => {
  await createCategory("Mercado", "#111111", "expense");
  await createTransaction({ description: "Feira", amount: 10, type: "expense", date: today(), category: "Mercado" });
  await open();
  expect(text()).toContain("Categoria | Mercado | Alimentação | Transporte | Lazer | Moradia | Outras…");

  await press("Outras categorias", "Pix");
  // Volta ao teclado com a escolhida à vista.
  expect(text()).toContain("Lazer | Pix | Outras…");
  expect(button("Pix").props.accessibilityState).toEqual({ selected: true });
});

it("trocar o tipo tira a categoria que não existe no outro e muda a ficha de pago", async () => {
  await open();
  await press("Outras categorias", "Pix", "Receita");
  expect(seen.form.transactionCategory).toBe("Pix");
  expect(text()).toContain("Já recebi");
  await press("Salário", "Despesa");
  expect(seen.form.transactionCategory).toBe("");
  await press("Já paguei");
  expect(seen.form.transactionPaid).toBe(false);
});

it("a descrição usa o lugar do teclado, sugere e o voltar do Android só fecha essa parte", async () => {
  await createTransaction({ description: "Uber", amount: 10, type: "expense", date: today(), category: "Transporte" });
  const handlers: Parameters<typeof BackHandler.addEventListener>[1][] = [];
  const back = {} as Parameters<(typeof handlers)[number]>[0];
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_, handler) => {
    handlers.push(handler);
    return { remove: () => handlers.splice(handlers.indexOf(handler), 1) };
  });
  await open();
  await press("Adicionar descrição");
  expect(text()).not.toContain("Já paguei");
  // O Android chama o último registrado primeiro.
  act(() => void handlers[handlers.length - 1](back));
  expect(seen.form.isTransactionModalOpen).toBe(true);
  expect(text()).toContain("Já paguei");

  await press("Adicionar descrição");
  await act(async () => tree.root.findByType(TextInput).props.onChangeText("ub"));
  await press("Usar Uber, despesa, Transporte");
  expect(seen.form).toMatchObject({ transactionTitle: "Uber", transactionCategory: "Transporte" });
  await press("1");
  expect(text()).toContain("Vai aparecer como “Uber”");
  act(() => void handlers[handlers.length - 1](back));
  expect(seen.form.isTransactionModalOpen).toBe(false);
  jest.restoreAllMocks();
});

it("parcelar pela ficha Repetir: mostra a parcela, a última data e grava a série", async () => {
  await open();
  await press("1", "2", "00", "00", "Lazer", "Parcelar ou repetir", "Parcelar", "3x");
  expect(text()).toContain("3x de R$ 400,00");
  expect(text()).toContain(`A última parcela cai em ${addMonthsToDateString(today(), 2)}.`);
  await press("Pronto");
  expect(button("Repetição: 3x de R$ 400,00")).toBeTruthy();
  await press("Salvar 3x de R$ 400,00");
  await settle();

  const saved = await getAllTransactions();
  expect(saved.map((row) => row.amount)).toEqual([400, 400, 400]);
  expect(saved.map((row) => row.date)).toContain(addMonthsToDateString(today(), 2));
});

it("“Outro” aceita qualquer número de parcelas e continua escolhido ao voltar", async () => {
  await open();
  await press("9", "00", "00", "Lazer", "Parcelar ou repetir", "Parcelar", "Outro");
  await act(async () => tree.root.findByType(TextInput).props.onChangeText("36"));
  await press("Pronto", "Repetição: 36x de R$ 25,00");
  expect(tree.root.findByType(TextInput).props.value).toBe("36");
  await press("12x");
  expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
  expect(seen.form.installmentCount).toBe(12);
});

it("todo mês e parcelar não se misturam, e “Uma vez” desfaz os dois", async () => {
  await open("income");
  await press("5", "00", "00", "Salário", "Parcelar ou repetir", "Parcelar", "Todo mês", "6 meses");
  expect(seen.form).toMatchObject({ isRecurring: true, recurringMonths: 6, installmentCount: 1 });
  await press("Uma vez", "Pronto");
  expect(seen.form).toMatchObject({ isRecurring: false, installmentCount: 1 });

  await press("Parcelar ou repetir", "Todo mês", "6 meses", "Pronto", "Salvar R$ 500,00 por 6 meses");
  await settle();
  expect(await getAllTransactions()).toHaveLength(6);
});

it("editar abre direto o formulário completo", async () => {
  await open();
  await press("Fechar");
  await act(async () =>
    seen.actions.handleOpenEditTransaction({ id: "1", description: "Feira", amount: 10, type: "expense", date: today(), category: "Lazer" } as never),
  );
  await settle();
  expect(text()).toContain("Editar transação");
});
