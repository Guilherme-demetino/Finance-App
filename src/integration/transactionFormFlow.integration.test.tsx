import React from "react";
import { BackHandler, Text as RNText, TextInput, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { TransactionFormContainer } from "../components/dashboard/TransactionFormContainer";
import { DashboardProviders } from "../context/DashboardProviders";
import { useTransactionActions, useTransactionForm } from "../context/TransactionFormContext";
import { createCategory } from "../database/categories";
import { resetDatabase } from "../database/sqlite";
import { createRecurringTransactions, createTransaction, getAllTransactions } from "../database/transactions";
import { createSqlJsDatabase } from "../test/sqliteFake";
import type { DisplayTransaction } from "../types";
import { addMonthsToDateString, formatDateToString } from "../utils/dates";

/** Integração do formulário de transação (lançar, editar e ler recibo): do toque no teclado até o banco em memória. */
const mockState: { db: unknown } = { db: null };
jest.mock("expo-sqlite", () => ({ openDatabaseSync: () => mockState.db }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("expo-image-picker", () => ({}));
const mockScan = { camera: jest.fn(), library: jest.fn() };
jest.mock("../services/receiptScan", () => ({
  scanReceiptFromCamera: () => mockScan.camera(),
  scanReceiptFromLibrary: () => mockScan.library(),
}));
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
async function mount() {
  await act(async () => {
    tree = create(
      <DashboardProviders>
        <Probe />
        <TransactionFormContainer />
      </DashboardProviders>,
    );
  });
  await settle();
}
async function open(shortcut: "income" | "expense" | "receipt" = "expense") {
  await mount();
  await act(async () => seen.actions.openFromShortcut(shortcut));
  await settle();
}

const today = () => formatDateToString(new Date());

beforeAll(async () => {
  mockState.db = await createSqlJsDatabase();
});
beforeEach(async () => {
  await resetDatabase();
  mockScan.camera.mockReset();
  mockScan.library.mockReset();
});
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

/** Abre a edição de uma transação do banco, como o Histórico faz. */
async function edit(description: string) {
  await mount();
  const row = (await getAllTransactions()).filter((item) => item.description === description).sort((x, y) => x.id - y.id)[0];
  await act(async () =>
    seen.actions.handleOpenEditTransaction({
      id: String(row.id),
      description: row.description,
      amount: row.amount,
      type: row.type,
      date: row.date,
      category: row.category_id,
      account: row.account,
      paid: row.paid === 1,
      recurrenceGroupId: row.recurrence_group_id,
    } as DisplayTransaction),
  );
  await settle();
}

describe("editar", () => {
  it("abre preenchido, sem Repetir; o primeiro algarismo começa um valor novo", async () => {
    await createTransaction({ description: "Feira", amount: 87.3, type: "expense", date: today(), category: "Lazer" });
    await edit("Feira");
    expect(text()).toContain("Editando “Feira”");
    expect(() => button("Parcelar ou repetir")).toThrow();
    expect(() => button("Aplicar a mudança em: só esta")).toThrow();

    await press("Apagar");
    expect(seen.form.transactionAmount).toBe("8,73");
    await press("5", "Transporte", "Salvar alterações");
    await settle();
    expect(await getAllTransactions()).toMatchObject([{ description: "Feira", amount: 87.35, category_id: "Transporte" }]);

    act(() => tree.unmount());
    await edit("Feira");
    await press("5", "00");
    expect(seen.form.transactionAmount).toBe("5,00");
    await press("Fechar");
    expect(seen.form.editingTransactionId).toBeNull();
  });

  it("numa série, escolhe entre só esta e esta e as próximas", async () => {
    await createRecurringTransactions({ description: "Aluguel", amount: 900, type: "expense", date: today(), category: "Moradia" }, 3);
    await edit("Aluguel");
    await press("Aplicar a mudança em: só esta", "Esta e as próximas", "Pronto", "9", "5", "00");
    await press("Salvar esta e as próximas");
    await settle();
    const amounts = (await getAllTransactions()).map((row) => row.amount);
    expect(new Set(amounts).size).toBe(1);
    expect(amounts[0]).toBe(95);
  });
});

describe("recibo", () => {
  it("chama a câmera uma vez e, lido, volta ao valor com os campos preenchidos", async () => {
    mockScan.camera.mockResolvedValue({ status: "ok", text: "SUPERMERCADO BOM PRECO\nTOTAL R$ 38,60\nDATA 15/09/2026" });
    await open("receipt");
    expect(mockScan.camera).toHaveBeenCalledTimes(1);
    expect(seen.form).toMatchObject({
      transactionType: "expense",
      transactionTitle: "SUPERMERCADO BOM PRECO",
      transactionAmount: "38,60",
      transactionDate: "15/09/2026",
      transactionCategory: "Alimentação",
    });
    expect(button("Salvar R$ 38,60").props.disabled).toBe(false);
  });

  it("cancelar ou não ler deixa a galeria à mão, e dá para seguir sem recibo", async () => {
    mockScan.camera.mockResolvedValue({ status: "no-text" });
    mockScan.library.mockResolvedValue({ status: "cancelled" });
    await open("receipt");
    expect(text()).toContain("Não encontrei nenhum texto legível");
    await press("Escolher foto do recibo na galeria");
    expect(mockScan.library).toHaveBeenCalledTimes(1);
    await press("Preencher sem recibo");
    expect(text()).toContain("Digite o valor");
  });
});

it("a lixeira da categoria criada pede confirmação e tira a escolha", async () => {
  await createCategory("Mercado", "#111111", "expense");
  await open();
  await press("Outras categorias");
  expect(() => button("Excluir Lazer")).toThrow();
  await press("Mercado", "Outras categorias", "Excluir Mercado", "Excluir");
  await settle();
  expect(seen.form.transactionCategory).toBe("");
  expect(() => button("Mercado")).toThrow();
});

it("sugestão com conta apagada mantém a conta escolhida e some depois de aplicada", async () => {
  await createTransaction({ description: "Salário extra", amount: 10, type: "income", date: today(), category: "Pix", account: "Apagada" });
  await open();
  await press("Adicionar descrição");
  await act(async () => tree.root.findByType(TextInput).props.onChangeText("extra"));
  await press("Usar Salário extra, receita, Pix");
  expect(seen.form).toMatchObject({ transactionType: "income", transactionCategory: "Pix", transactionAccount: "Conta principal" });
  await press("Descrição: Salário extra");
  expect(() => button("Usar Salário extra, receita, Pix")).toThrow();
});
