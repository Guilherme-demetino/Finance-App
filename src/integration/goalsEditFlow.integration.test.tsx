import React from "react";
import { Text as RNText, TextInput, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import DashboardBudgetScreen from "../app/dashboard/budget";
import { SavingsModalsContainer } from "../components/dashboard/SavingsModalsContainer";
import { useAccountFilter } from "../context/AccountFilterContext";
import { useAlertState } from "../context/AlertContext";
import { DashboardProviders } from "../context/DashboardProviders";
import { getBudget } from "../database/budgets";
import { getCategoryBudgets, setCategoryBudget } from "../database/categoryBudgets";
import { createSavingsGoal, getAllSavingsGoals } from "../database/savingsGoals";
import { resetDatabase } from "../database/sqlite";
import { createTransaction } from "../database/transactions";
import { createSqlJsDatabase } from "../test/sqliteFake";

/**
 * Integração: editar metas de economia e metas por categoria na tela do Orçamento, pelos botões de
 * verdade, com providers e banco de verdade (SQLite em memória). Só os módulos nativos e a animação
 * são trocados.
 */
const mockState: { db: unknown } = { db: null };

jest.mock("expo-sqlite", () => ({ openDatabaseSync: () => mockState.db }));
jest.mock("expo-image-picker", () => ({}));
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("react-native-reanimated", () => jest.requireActual("../test/reanimatedMock").createReanimatedMock());
// O calendário tem testes próprios.
jest.mock("../components/forms/CalendarPicker", () => ({ CalendarPicker: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
jest.setTimeout(20_000);

const pad = (n: number) => String(n).padStart(2, "0");
const now = new Date();
const MONTH = pad(now.getMonth() + 1);
const YEAR = String(now.getFullYear());
const firstOfMonth = `01/${MONTH}/${YEAR}`;

async function seed() {
  await createSavingsGoal({ name: "Viagem", targetAmount: 5000, savedAmount: 1250.5, deadline: "31/12/2030", createdDate: "01/09/2026" });
  await createSavingsGoal({ name: "Carro", targetAmount: 30000, savedAmount: 0, deadline: null, createdDate: "01/09/2026" });
  // O gasto do mês é o que faz a categoria aparecer na lista de metas.
  await createTransaction({ description: "Mercado", amount: 300, type: "expense", category: "Alimentação", date: firstOfMonth });
  await createTransaction({ description: "Cinema", amount: 50, type: "expense", category: "Lazer", date: firstOfMonth });
  await setCategoryBudget("Alimentação", MONTH, YEAR, 500, false);
}

const seen = {} as { alert: ReturnType<typeof useAlertState>; accounts: ReturnType<typeof useAccountFilter> };
function Probe() {
  Object.assign(seen, { alert: useAlertState(), accounts: useAccountFilter() });
  return null;
}

const mounted: ReactTestRenderer[] = [];
let tree: ReactTestRenderer;
const settle = (ms = 40) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

const flat = (node: unknown): string => [node].flat(Infinity).join("");
const screenText = () =>
  tree.root
    .findAllByType(RNText)
    .map((node) => flat(node.props.children))
    .join(" | ");

/** Botões pelo rótulo de acessibilidade ou, na falta dele, pelo texto (o mais interno por último). */
const buttons = (label: string) =>
  tree.root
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
const field = (label: string) => {
  const found = tree.root.findAllByType(TextInput).find((node) => node.props.accessibilityLabel === label);
  if (!found) throw new Error(`campo "${label}" não encontrado`);
  return found;
};
const typeInto = async (label: string, value: string) => {
  await act(async () => {
    field(label).props.onChangeText(value);
  });
};

beforeAll(async () => {
  mockState.db = await createSqlJsDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  await seed();
  jest.spyOn(console, "error").mockImplementation(() => {});
  await act(async () => {
    tree = create(
      <DashboardProviders>
        <Probe />
        <DashboardBudgetScreen />
        <SavingsModalsContainer />
      </DashboardProviders>,
    );
    mounted.push(tree);
  });
  await settle(80);
});

afterEach(() => {
  act(() => {
    mounted.splice(0).forEach((t) => t.unmount());
  });
  jest.restoreAllMocks();
});

const goalNamed = async (name: string) => (await getAllSavingsGoals()).find((goal) => goal.name === name)!;
const categoryGoal = async (category: string) =>
  (await getCategoryBudgets(MONTH, YEAR)).find((row) => row.category.toLowerCase() === category.toLowerCase());

describe("botões de editar na tela do Orçamento", () => {
  it("cada meta de economia e cada categoria abrem para editar", async () => {
    await press("Ver as categorias sem meta");
    for (const name of ["Viagem", "Carro"]) expect(has(`Editar meta ${name}`)).toBe(true);
    for (const name of ["Alimentação", "Lazer"]) expect(has(`Editar meta de ${name}`)).toBe(true);
  });
});

describe("editar meta de economia (tela + banco)", () => {
  it("abre o formulário preenchido, salva as mudanças no banco e atualiza o cartão", async () => {
    await press("Editar meta Viagem");

    expect(screenText()).toContain("Editar meta de economia");
    expect(field("Nome da meta").props.value).toBe("Viagem");
    expect(field("Valor da meta").props.value).toBe("5.000,00");
    expect(field("Valor já guardado").props.value).toBe("1.250,50");

    await act(async () => {
      field("Nome da meta").props.onChangeText("Viagem ao Japão");
    });
    await typeInto("Valor da meta", "900000");
    await typeInto("Valor já guardado", "150000");
    await press("Salvar alterações");
    await settle(80);

    expect(await goalNamed("Viagem ao Japão")).toMatchObject({ target_amount: 9000, saved_amount: 1500, deadline: "31/12/2030" });
    expect((await getAllSavingsGoals()).map((goal) => goal.name).sort()).toEqual(["Carro", "Viagem ao Japão"]);
    const text = screenText();
    expect(text).toContain("Viagem ao Japão");
    expect(text).toContain("16% de R$ 9.000");
    expect(seen.alert.toast?.message).toBe("Meta de economia atualizada");
    // O formulário fecha.
    expect(has("Salvar alterações")).toBe(false);
  });

  it("só a meta editada muda; a outra fica igual", async () => {
    await press("Editar meta Viagem");
    await typeInto("Valor da meta", "1000000");
    await press("Salvar alterações");
    await settle(80);

    expect(await goalNamed("Carro")).toMatchObject({ target_amount: 30000, saved_amount: 0 });
  });

  it("dá para tirar o prazo da meta", async () => {
    await press("Editar meta Viagem");

    await press("Remover prazo");
    await press("Salvar alterações");
    await settle(80);

    expect((await goalNamed("Viagem")).deadline).toBeNull();
  });

  it("nome apagado: avisa e não altera nada no banco", async () => {
    await press("Editar meta Viagem");
    await act(async () => {
      field("Nome da meta").props.onChangeText("   ");
    });

    await press("Salvar alterações");

    expect(screenText()).toContain("Preencha o nome da meta e o valor que você quer juntar.");
    expect(await goalNamed("Viagem")).toMatchObject({ target_amount: 5000 });
  });

  it("editar não vira criar: sem duplicar a meta", async () => {
    await press("Editar meta Carro");
    await typeInto("Valor da meta", "4000000");
    await press("Salvar alterações");
    await settle(80);

    expect(await getAllSavingsGoals()).toHaveLength(2);
    expect(await goalNamed("Carro")).toMatchObject({ target_amount: 40000 });
  });

  it("editar outra meta depois abre o formulário com os dados dela", async () => {
    await press("Editar meta Viagem");
    await press("Salvar alterações");
    await settle(80);

    await press("Editar meta Carro");

    expect(field("Nome da meta").props.value).toBe("Carro");
    expect(field("Valor da meta").props.value).toBe("30.000,00");
    expect(field("Valor já guardado").props.value).toBe("");
  });
});

describe("excluir meta de economia (tela + banco)", () => {
  it("fica no formulário e pede confirmação", async () => {
    await press("Editar meta Viagem");
    await press("Excluir meta");
    expect(await getAllSavingsGoals()).toHaveLength(2);
    expect(screenText()).toContain('Excluir a meta "Viagem"?');

    await press("Excluir");
    await settle(80);

    expect((await getAllSavingsGoals()).map((goal) => goal.name)).toEqual(["Carro"]);
    expect(has("Salvar alterações")).toBe(false);
  });
});

describe("cobrir com a sobra de outra categoria (tela + banco)", () => {
  it("move só neste mês, avisa e desfaz", async () => {
    await createTransaction({ description: "Feira", amount: 260, type: "expense", category: "Alimentação", date: firstOfMonth });
    await setCategoryBudget("Alimentação", MONTH, YEAR, 500, true);
    await press("Ver as categorias sem meta");
    await press("Editar meta de Lazer");
    await typeInto("Valor da meta de Lazer", "20000");
    await press("Salvar meta de Lazer"); // relê as metas, mas não as transações
    await act(async () => seen.accounts.setSelectedAccount("Nubank")); // trocar de conta relê as transações
    await settle(80);

    await press("Editar meta de Alimentação");
    await press("Cobrir R$ 60 de Alimentação com Lazer, só este mês");
    await settle(80);

    expect([(await categoryGoal("Alimentação"))?.amount, (await categoryGoal("Lazer"))?.amount]).toEqual([560, 140]);
    expect(seen.alert.toast?.message).toBe("R$ 60 de Lazer foram para Alimentação");

    await act(async () => seen.alert.toast?.onUndo?.());
    await settle(80);
    expect([(await categoryGoal("Alimentação"))?.amount, (await categoryGoal("Lazer"))?.amount]).toEqual([500, 200]);
    expect(screenText()).toContain("R$ 560 de R$ 500");
  });
});

describe("editar metas por categoria (tela + banco)", () => {
  it("abre com a meta atual, salva o novo valor no banco e atualiza o cartão", async () => {
    await press("Editar meta de Alimentação");
    await press("Digitar a meta de Alimentação, R$ 500");
    expect(field("Valor da meta de Alimentação").props.value).toBe("500,00");

    await typeInto("Valor da meta de Alimentação", "75000");
    await press("Salvar meta de Alimentação");
    await settle(80);

    expect(await categoryGoal("Alimentação")).toMatchObject({ amount: 750 });
    expect(screenText()).toContain("R$ 300 de R$ 750");
    expect(screenText()).toContain("Resta R$ 450");
  });

  it("define a meta de uma categoria que ainda não tinha", async () => {
    expect(await categoryGoal("Lazer")).toBeUndefined();

    await press("Ver as categorias sem meta");
    await press("Editar meta de Lazer");
    expect(field("Valor da meta de Lazer").props.value).toBe("");
    await typeInto("Valor da meta de Lazer", "20000");
    await press("Salvar meta de Lazer");
    await settle(80);

    expect(await categoryGoal("Lazer")).toMatchObject({ amount: 200 });
    expect(screenText()).toContain("R$ 50 de R$ 200");
  });

  it("remover meta: pede confirmação, apaga do banco e o cartão volta a convidar para definir", async () => {
    await press("Editar meta de Alimentação");
    await press("Remover meta de Alimentação");
    expect(await categoryGoal("Alimentação")).toMatchObject({ amount: 500 }); // ainda não

    await press("Remover");
    await settle(80);

    expect(await categoryGoal("Alimentação")).toBeUndefined();
    expect(screenText()).toContain("R$ 300 gastos, sem meta");
    // A categoria e os gastos continuam.
    expect(has("Editar meta de Alimentação")).toBe(true);
  });

  it("cancelar a remoção mantém a meta", async () => {
    await press("Editar meta de Alimentação");
    await press("Remover meta de Alimentação");

    await press("Cancelar");

    expect(await categoryGoal("Alimentação")).toMatchObject({ amount: 500 });
  });

  it("salvar vazio avisa e não mexe na meta que existe", async () => {
    await press("Editar meta de Alimentação");
    await press("Digitar a meta de Alimentação, R$ 500");
    await typeInto("Valor da meta de Alimentação", "");

    await press("Salvar meta de Alimentação");

    expect(screenText()).toContain('Digite um valor maior que zero, ou use "Remover meta".');
    expect(await categoryGoal("Alimentação")).toMatchObject({ amount: 500 });
  });

  it("remover a meta de uma categoria não mexe nas de outras", async () => {
    await setCategoryBudget("Lazer", MONTH, YEAR, 200, false);
    await act(async () => {
      tree.update(
        <DashboardProviders>
          <Probe />
          <DashboardBudgetScreen />
          <SavingsModalsContainer />
        </DashboardProviders>,
      );
    });
    await press("Editar meta de Alimentação");
    await press("Remover meta de Alimentação");
    await press("Remover");
    await settle(80);

    expect(await categoryGoal("Alimentação")).toBeUndefined();
    expect(await categoryGoal("Lazer")).toMatchObject({ amount: 200 });
  });
});

describe("orçamento total (tela + banco)", () => {
  const setTotal = async (digits: string) => {
    await typeInto("Orçamento total do mês", digits);
    await press("Salvar orçamento total");
    await settle(80);
  };

  it("define o total e passa a mostrar quanto ainda pode gastar", async () => {
    await press("Definir orçamento");
    await setTotal("100000");

    expect(await getBudget(MONTH, YEAR)).toBe(1000);
    expect(screenText()).toContain("Ainda pode gastar");
    expect(screenText()).toContain("Gastou R$ 350 (35%)");
    expect(screenText()).toContain("R$ 500 livres");
  });

  it("zero não é salvo, e cancelar não muda nada", async () => {
    await press("Definir orçamento");
    await setTotal("");
    expect(screenText()).toContain("Digite um valor maior que zero.");
    await press("Cancelar");

    expect(await getBudget(MONTH, YEAR)).toBeNull();
    expect(has("Definir orçamento")).toBe(true);
  });

  it("com uma conta em foco continua somando todas, e avisa", async () => {
    await createTransaction({ description: "Farmácia", amount: 150, type: "expense", category: "Alimentação", date: firstOfMonth, account: "Nubank" });
    await press("Definir orçamento");
    await setTotal("100000");
    await act(async () => seen.accounts.setSelectedAccount("Nubank"));
    await settle(80);

    expect(screenText()).toContain("Gastou R$ 500 (50%)");
    expect(screenText()).toContain("Soma todas as contas, não só Nubank.");
    expect(screenText()).toContain("R$ 450 de R$ 500");
  });
});
