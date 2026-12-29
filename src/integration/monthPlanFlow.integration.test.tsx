import React from "react";
import { Text as RNText, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import DashboardBudgetScreen from "../app/dashboard/budget";
import { MonthPlanSheetContainer } from "../components/dashboard/MonthPlanContainer";
import { useAlertState } from "../context/AlertContext";
import { DashboardProviders } from "../context/DashboardProviders";
import { usePeriod } from "../context/PeriodContext";
import { getBudget, setBudget } from "../database/budgets";
import { getCategoryBudgets, setCategoryBudget } from "../database/categoryBudgets";
import { resetDatabase } from "../database/sqlite";
import { setMeta } from "../database/appMeta";
import { createTransaction } from "../database/transactions";
import { createSqlJsDatabase } from "../test/sqliteFake";

/** Integração: montar o orçamento do mês seguinte, com a tela, os providers e o banco de verdade. Só a data é fixa. */
const mockState: { db: unknown } = { db: null };

jest.mock("expo-sqlite", () => ({ openDatabaseSync: () => mockState.db }));
jest.mock("expo-image-picker", () => ({}));
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("react-native-reanimated", () => jest.requireActual("../test/reanimatedMock").createReanimatedMock());
jest.mock("../components/forms/CalendarPicker", () => ({ CalendarPicker: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
jest.setTimeout(20_000);

const seen = {} as { alert: ReturnType<typeof useAlertState>; period: ReturnType<typeof usePeriod> };
function Probe() {
  Object.assign(seen, { alert: useAlertState(), period: usePeriod() });
  return null;
}

let tree: ReactTestRenderer | null = null;
const settle = (ms = 60) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
const flat = (node: unknown): string => [node].flat(Infinity).join("");
const screenText = () =>
  tree!.root
    .findAllByType(RNText)
    .map((node) => flat(node.props.children))
    .join(" | ");
const buttons = (label: string) =>
  tree!.root
    .findAllByType(TouchableOpacity)
    .filter(
      (node) =>
        node.props.accessibilityLabel === label ||
        (node.props.accessibilityLabel === undefined && node.findAllByType(RNText).some((t) => flat(t.props.children) === label)),
    );
const has = (label: string) => buttons(label).length > 0;
const press = async (label: string) => {
  const found = buttons(label);
  if (found.length === 0) throw new Error(`botão "${label}" não encontrado`);
  await act(async () => {
    found[found.length - 1].props.onPress();
  });
  await settle();
};

/** Só a data é de mentira: os temporizadores continuam de verdade. */
const setToday = (date: Date) =>
  jest.useFakeTimers({
    now: date,
    doNotFake: ["hrtime", "nextTick", "performance", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame",
      "requestIdleCallback", "cancelIdleCallback", "setImmediate", "clearImmediate", "setInterval", "clearInterval", "setTimeout", "clearTimeout"],
  });

async function open(date = new Date(2026, 11, 28, 12)) {
  setToday(date);
  await act(async () => {
    tree = create(
      <DashboardProviders>
        <Probe />
        <DashboardBudgetScreen />
        <MonthPlanSheetContainer />
      </DashboardProviders>,
    );
  });
  await settle(100);
}

const spend = (category: string, amount: number, date: string) =>
  createTransaction({ description: category, amount, type: "expense", category, date });
const january = async () => Object.fromEntries((await getCategoryBudgets("01", "2027")).map((row) => [row.category, row.amount]));

beforeAll(async () => {
  mockState.db = await createSqlJsDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  await setMeta("month_plan_dismissed", ""); // essa tabela sobrevive ao "zerar dados"
  jest.spyOn(console, "error").mockImplementation(() => {});
  for (const month of ["09", "10", "11"]) {
    await spend("Alimentação", 1200, `10/${month}/2026`);
    await spend("Lazer", 300, `10/${month}/2026`);
    await createTransaction({ description: "Salário", amount: 4000, type: "income", category: "Salário", date: `05/${month}/2026` });
  }
  await spend("Alimentação", 90, "10/12/2026"); // o mês que ainda corre fica fora da média
  await setBudget("12", "2026", 2000);
  await setCategoryBudget("Alimentação", "12", "2026", 1500, true);
});

afterEach(() => {
  act(() => tree?.unmount());
  tree = null;
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it("no fim do mês convida, parte da média, aceita ajuste e grava só janeiro; desfazer volta tudo", async () => {
  await open();
  expect(screenText()).toContain("Janeiro começa em 4 dias");

  await press("Montar janeiro");
  expect(has("Digitar Alimentação, R$ 1.200")).toBe(true);
  expect(has("Digitar Sem meta, R$ 300")).toBe(true);
  expect(screenText()).toContain("Sobra R$ 2.500");

  await press("Aumentar Alimentação em R$ 50");
  await press("Usar R$ 1.550 em janeiro");

  expect(await getBudget("01", "2027")).toBe(1550);
  expect(await january()).toEqual({ Alimentação: 1250 });
  expect(await getBudget("12", "2026")).toBe(2000);
  expect((await getCategoryBudgets("12", "2026"))[0].amount).toBe(1500);
  expect((await getCategoryBudgets("02", "2027"))[0].amount).toBe(1500); // a que repete segue de fevereiro em diante
  expect(seen.alert.toast?.message).toBe("Orçamento de janeiro pronto");
  expect(has("Montar janeiro")).toBe(false);

  await act(async () => seen.alert.toast?.onUndo?.());
  await settle(100);
  expect(await getBudget("01", "2027")).toBeNull();
  expect(await january()).toEqual({ Alimentação: 1500 });
  expect(has("Montar janeiro")).toBe(true);
});

it("repetir dezembro usa o total e as metas dele, e o valor pode ser digitado", async () => {
  await open();
  await press("Montar janeiro");
  await press("Repetir dezembro");
  expect(has("Usar R$ 2.000 em janeiro")).toBe(true);

  await press("Digitar Alimentação, R$ 1.500");
  for (const key of ["9", "00", "00"]) await press(key);
  await press("Usar esse valor em Alimentação");
  expect(has("Usar R$ 1.400 em janeiro")).toBe(true);
});

it("gastos acima da renda avisam quanto passa", async () => {
  await open();
  await press("Montar janeiro");
  await press("Digitar Renda prevista, R$ 4.000");
  for (const key of ["1", "00", "00"]) await press(key);
  await press("Usar esse valor em Renda prevista");
  await press("Aumentar Renda prevista em R$ 100");
  expect(screenText()).toContain("Passa R$ 1.300 da renda");
});

it("zerar uma categoria que repete tira a meta dela só em janeiro", async () => {
  await setCategoryBudget("Viagem", "12", "2026", 50, true);
  await open();
  await press("Montar janeiro");
  await press("Repetir dezembro");
  await press("Diminuir Viagem em R$ 50");
  await press("Usar R$ 1.950 em janeiro");
  expect(await january()).toEqual({ Alimentação: 1500, Viagem: 0 });
});

it('"Agora não" esconde o convite daquele mês, mesmo ao abrir de novo', async () => {
  await open();
  await press("Agora não, orçamento de janeiro");
  expect(has("Montar janeiro")).toBe(false);
  act(() => tree?.unmount());

  await open();
  expect(has("Montar janeiro")).toBe(false);
  expect(await getBudget("01", "2027")).toBeNull();
});

it("no meio do mês com orçamento não aparece; num mês atual sem orçamento, sim", async () => {
  await open(new Date(2026, 11, 15, 12));
  expect(screenText()).not.toMatch(/Montar/);
  act(() => tree?.unmount());

  await open(new Date(2027, 0, 3, 12));
  expect(screenText()).toContain("Janeiro ainda não tem orçamento");
  await press("Montar janeiro");
  await press("Repetir dezembro");
  await press("Usar R$ 2.000 em janeiro");
  // O mês montado é o que está na tela: o cartão principal já mostra o total.
  expect(has("Editar orçamento total, R$ 2.000")).toBe(true);
});

it("olhando um mês antigo o convite não aparece", async () => {
  await open();
  await act(async () => seen.period.setSelectedMonth("Outubro"));
  await settle(100);
  expect(has("Montar janeiro")).toBe(false);
});
