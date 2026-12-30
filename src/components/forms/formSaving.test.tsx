import React from "react";
import { Text as RNText, TextInput, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import type { CreditCardRow, DebtRow, SavingsGoalRow } from "../../types";
import { formatCurrencyInput } from "../../utils/currency";
import { CardFormModal } from "../creditCards/CardFormModal";
import { PurchaseFormModal } from "../creditCards/PurchaseFormModal";
import { DebtForm } from "../debts/DebtForm";
import { SettleDebtSheet } from "../debts/SettleDebtSheet";
import { OnboardingInstallmentModal } from "../onboarding/OnboardingInstallmentModal";
import { OnboardingRecurringModal } from "../onboarding/OnboardingRecurringModal";
import { SavingsDepositModal } from "../savings/SavingsDepositModal";
import { SubscriptionFormModal } from "../subscriptions/SubscriptionFormModal";
import { AccountChoiceModal } from "./AccountChoiceModal";
import { AccountModal } from "./AccountModal";
import { CategoryModal } from "./CategoryModal";

// O que cada formulário grava, avisa e cancela: garante que mexer no visual não muda o comportamento.
const mockRefresh = jest.fn();
const mockCreateAccount = jest.fn();
const mockCreateCategory = jest.fn();

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("react-native-reanimated", () => jest.requireActual("../../test/reanimatedMock").createReanimatedMock());
jest.mock("./CalendarPicker", () => ({ CalendarPicker: () => null }));
jest.mock("../../database/accounts", () => ({
  DEFAULT_ACCOUNT_NAME: "Conta principal",
  createAccount: (...args: unknown[]) => mockCreateAccount(...args),
}));
jest.mock("../../database/categories", () => ({ createCategory: (...args: unknown[]) => mockCreateCategory(...args) }));
jest.mock("../../hooks/useAccounts", () => ({
  useAccounts: () => ({
    options: [
      { id: null, name: "Conta principal", color: "#111111" },
      { id: 2, name: "Poupança", color: "#222222" },
    ],
    refresh: mockRefresh,
  }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let tree: ReactTestRenderer;
const mount = (element: React.ReactElement) => act(() => void (tree = create(element)));

const flat = (node: unknown): string => [node].flat(Infinity).join("");
const screenText = () => tree.root.findAllByType(RNText).map((node) => flat(node.props.children)).join(" | ");
async function press(label: string) {
  const found = tree.root
    .findAllByType(TouchableOpacity)
    .filter((node) => node.findAllByType(RNText).some((text) => flat(text.props.children) === label));
  if (found.length === 0) throw new Error(`botão "${label}" não encontrado`);
  await act(async () => found[found.length - 1].props.onPress());
}
const type = (placeholder: string, text: string) =>
  act(() => tree.root.findAllByType(TextInput).filter((node) => node.props.placeholder === placeholder)[0].props.onChangeText(text));

beforeEach(() => jest.clearAllMocks());
afterEach(() => act(() => tree.unmount()));

const CARD = { id: 1, name: "Nubank", closing_day: 28, due_day: 5, credit_limit: null, account: "Conta principal" } as CreditCardRow;
const DEBT = { id: 3, person: "João", amount: 150, type: "lent" } as DebtRow;
const GOAL = { id: 7, name: "Viagem", target_amount: 5000, saved_amount: 100 } as SavingsGoalRow;

const pressLabel = (label: string) =>
  act(() => tree.root.findAllByType(TouchableOpacity).find((node) => node.props.accessibilityLabel === label)!.props.onPress());
const keys = async (...list: string[]) => {
  for (const key of list) await press(key);
};
const isDisabled = (label: string) =>
  tree.root
    .findAllByType(TouchableOpacity)
    .find((node) => node.findAllByType(RNText).some((text) => flat(text.props.children) === label))!.props.disabled;

describe("formulário de dívida", () => {
  it("nova: só salva com valor e pessoa, escrita ou escolhida", async () => {
    const onSave = jest.fn();
    mount(<DebtForm people={["Mãe"]} onClose={jest.fn()} onSave={onSave} />);
    expect(isDisabled("Salvar")).toBe(true);
    await keys("1", "5", "0", "00");
    expect(isDisabled("Salvar")).toBe(true);
    expect(screenText()).toContain("Escolha quem te deve");

    await press("Outra pessoa…");
    type("Ex: João", " Ana ");
    await press("Pronto");
    await press("Salvar R$ 150");
    expect(onSave).toHaveBeenLastCalledWith({ person: "Ana", amount: 150, type: "lent", description: null, dueDate: null, installments: null, paidAmount: 0 });

    await press("A pagar");
    await press("Mãe");
    pressLabel("Adicionar observação");
    type("Ex: Almoço de sexta", "Conserto");
    await press("Pronto");
    expect(screenText()).toContain("Você deve a Mãe");
    await press("Salvar R$ 150");
    expect(onSave).toHaveBeenLastCalledWith({ person: "Mãe", amount: 150, type: "borrowed", description: "Conserto", dueDate: null, installments: null, paidAmount: 0 });
  });

  it("parcelar: escolhe quantas vezes, já com um dia, e dá para voltar atrás", async () => {
    const onSave = jest.fn();
    mount(<DebtForm people={["Mãe"]} debt={null} onClose={jest.fn()} onSave={onSave} />);
    await keys("6", "00", "00");
    await press("Mãe");
    await press("Parcelar");
    await press("Em parcelas");
    await press("3x");
    expect(screenText()).toContain("3x de R$ 200");
    await press("Pronto");
    // Parcela sem data não existe.
    expect(screenText()).not.toContain("Tirar data");
    await press("Salvar 3x de R$ 200");
    expect(onSave).toHaveBeenLastCalledWith(
      expect.objectContaining({ amount: 600, installments: 3, dueDate: expect.stringMatching(/^\d{2}\/\d{2}\/\d{4}$/) }),
    );

    pressLabel("Parcelas: 3x de R$ 200");
    await press("De uma vez");
    await press("Pronto");
    await press("Tirar data");
    await press("Salvar R$ 600");
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ installments: null, dueDate: null }));
  });

  it("sem ninguém nas dívidas, oferece escrever o nome", () => {
    mount(<DebtForm onClose={jest.fn()} onSave={jest.fn()} />);
    expect(screenText()).toContain("Escrever o nome");
  });

  it("editar: abre preenchida, tira a data e não deixa o total abaixo do já recebido", async () => {
    const onSave = jest.fn();
    const debt = { ...DEBT, description: "Almoço", due_date: "30/12/2026", paid_amount: 50 };
    mount(<DebtForm debt={debt} onClose={jest.fn()} onSave={onSave} />);
    expect(screenText()).toContain("Editar dívida");
    expect(screenText()).not.toContain("A pagar");

    // O primeiro algarismo começa um valor novo.
    await keys("5", "0", "00");
    expect(screenText()).toContain("O total precisa ser maior que o já recebido");
    expect(isDisabled("Salvar alterações")).toBe(true);

    await press("Já recebido R$ 50");
    await keys("2", "0", "00");
    await press("Tirar data");
    await press("Salvar alterações");
    expect(onSave).toHaveBeenCalledWith({ person: "João", amount: 50, type: "lent", description: "Almoço", dueDate: null, installments: null, paidAmount: 20 });
  });

  it("editar sem pagamentos: dá para trocar o sentido e o nome", async () => {
    const onSave = jest.fn();
    mount(<DebtForm debt={{ ...DEBT, due_date: "30/12/2026" }} onClose={jest.fn()} onSave={onSave} />);
    await press("A pagar");
    pressLabel("Pessoa: João");
    type("Ex: João", "Léo");
    await press("Pronto");
    await press("Salvar alterações");
    expect(onSave).toHaveBeenCalledWith({ person: "Léo", amount: 150, type: "borrowed", description: null, dueDate: "30/12/2026", installments: null, paidAmount: 0 });
  });
});

describe("quitar dívida com outro valor", () => {
  it("aceita só uma parte do que falta, nunca zero nem a mais", async () => {
    const onConfirm = jest.fn();
    mount(<SettleDebtSheet debt={{ ...DEBT, paid_amount: 50 }} account="Poupança" onClose={jest.fn()} onConfirm={onConfirm} />);
    expect(screenText()).toContain("Quanto João te pagou?");
    expect(screenText()).toContain("Falta R$ 100 · entra em Poupança");
    const save = () => tree.root.findAllByType(TouchableOpacity).find((node) => node.props.accessibilityLabel === "Confirmar recebimento")!;
    expect(save().props.disabled).toBe(true);

    for (const key of ["1", "0", "0", "0", "1"]) await press(key);
    expect(screenText()).toContain("Passa do que falta (R$ 100)");
    expect(save().props.disabled).toBe(true);

    for (let i = 0; i < 5; i++) act(() => tree.root.findAllByType(TouchableOpacity).find((node) => node.props.accessibilityLabel === "Apagar")!.props.onPress());
    for (const key of ["3", "0", "5", "0"]) await press(key);
    expect(screenText()).toContain("Ainda vai faltar R$ 69,50");
    await press("Recebi R$ 30,50");
    expect(onConfirm).toHaveBeenCalledWith(30.5);
  });

  it("dívida sua: fala em pagar, e o valor cheio quita", async () => {
    mount(<SettleDebtSheet debt={{ ...DEBT, type: "borrowed" }} account="Poupança" onClose={jest.fn()} onConfirm={jest.fn()} />);
    expect(screenText()).toContain("Quanto você pagou a João?");
    for (const key of ["1", "5", "0", "00"]) await press(key);
    expect(screenText()).toContain("Quita a dívida · sai de Poupança");
  });
});

it("escolher conta: a conta criada na hora já fica escolhida", async () => {
  const onConfirm = jest.fn();
  mount(<AccountChoiceModal title="Importar" message="2 novas" confirmLabel="Importar agora" onCancel={jest.fn()} onConfirm={onConfirm} />);
  await press("Nova");
  type("Ex: Carteira, Nubank, Poupança", "Inter");
  await press("Salvar conta");
  expect(mockRefresh).toHaveBeenCalled();
  await press("Importar agora");
  expect(onConfirm).toHaveBeenLastCalledWith("Inter");
});

it("importar extrato: mostra o resumo e importa na conta escolhida", async () => {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  mount(
    <AccountChoiceModal title="Importar transações" message="2 transações novas" confirmLabel="Importar" onCancel={onCancel} onConfirm={onConfirm} />,
  );
  expect(screenText()).toContain("2 transações novas");
  await press("Cancelar");
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
  await press("Poupança");
  await press("Importar");
  expect(onConfirm).toHaveBeenCalledWith("Poupança");
});

it("cartão: avisa sem nome e salva com a conta escolhida", async () => {
  const onSave = jest.fn();
  mount(<CardFormModal visible onClose={jest.fn()} onSave={onSave} />);
  await press("Criar cartão");
  expect(onSave).not.toHaveBeenCalled();

  type("Ex: Nubank, Inter", "Nubank");
  type("Ex: 28", "28");
  type("Ex: 5", "5");
  await press("Poupança");
  await press("Criar cartão");
  expect(onSave).toHaveBeenCalledWith({ name: "Nubank", closingDay: 28, dueDay: 5, limit: null, account: "Poupança" });
});

it("compra no cartão: avisa sem descrição e salva", async () => {
  const onSave = jest.fn();
  mount(<PurchaseFormModal visible card={CARD} categoryOptions={["Lazer", "Outros"]} onClose={jest.fn()} onSave={onSave} />);
  await press("Lançar compra");
  expect(onSave).not.toHaveBeenCalled();

  type("Ex: Mercado, Notebook", "Mercado");
  type("R$ 0,00", "9990");
  await press("Lançar compra");
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ description: "Mercado", amount: 99.9, category: "Outros", installments: 1 }));
});

it("assinatura: avisa sem nome e salva", async () => {
  const onSave = jest.fn();
  mount(<SubscriptionFormModal visible onClose={jest.fn()} onSave={onSave} />);
  await press("Criar assinatura");
  expect(onSave).not.toHaveBeenCalled();

  type("Ex: Netflix, Spotify, Academia", "Netflix");
  type("R$ 0,00", "5590");
  type("Ex: 5", "10");
  await press("Criar assinatura");
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: "Netflix", amount: 55.9, cycle: "monthly", billingDay: 10 }));
});

it("meta de economia: guarda, retira e não deixa retirar mais do que tem", async () => {
  const onConfirm = jest.fn();
  mount(<SavingsDepositModal goal={GOAL} onClose={jest.fn()} onConfirm={onConfirm} />);
  const save = () => tree.root.findAllByType(TouchableOpacity).find((node) => /^(Guardar|Retirar) valor$/.test(node.props.accessibilityLabel))!;
  expect(save().props.disabled).toBe(true);

  for (const key of ["5", "0", "00"]) await press(key);
  await press("Guardar R$ 50");
  expect(onConfirm).toHaveBeenLastCalledWith(GOAL, 50);

  await press("Retirar");
  await press("Retirar R$ 50");
  expect(onConfirm).toHaveBeenLastCalledWith(GOAL, -50);

  for (const key of ["00", "00"]) await press(key);
  expect(screenText()).toContain("Você só tem");
  expect(save().props.disabled).toBe(true);
  expect(onConfirm).toHaveBeenCalledTimes(2);
});

it("caixinha sem meta: guarda sem falar de alvo", async () => {
  const onConfirm = jest.fn();
  const free = { ...GOAL, target_amount: 0, saved_amount: 100 };
  mount(<SavingsDepositModal goal={free} onClose={jest.fn()} onConfirm={onConfirm} />);
  for (const key of ["5", "0", "00"]) await press(key);
  expect(screenText()).toContain("fica com R$ 150");
  expect(screenText()).not.toContain("de R$ 0");
  await press("Guardar R$ 50");
  expect(onConfirm).toHaveBeenCalledWith(free, 50);
});

it("pré-cadastro, conta fixa: avisa e salva", async () => {
  const onSave = jest.fn();
  mount(<OnboardingRecurringModal visible months={12} onClose={jest.fn()} onSave={onSave} formatCurrency={formatCurrencyInput} />);
  await press("Adicionar");
  expect(screenText()).toContain("Preencha o título, o valor e um dia do mês");

  type("Ex: Salário", "Salário");
  type("R$ 0,00", "300000");
  type("5", "5");
  await press("Adicionar");
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ type: "income", title: "Salário", amount: 3000, day: 5 }));
});

it("pré-cadastro, compra parcelada: avisa e salva", async () => {
  const onSave = jest.fn();
  mount(<OnboardingInstallmentModal visible onClose={jest.fn()} onSave={onSave} formatCurrency={formatCurrencyInput} />);
  await press("Adicionar");
  expect(screenText()).toContain("Preencha o título e o valor de cada parcela.");

  type("Ex: Celular", "Celular");
  type("R$ 0,00", "10000");
  type("Ex: 3", "3");
  type("Ex: 10", "10");
  await press("Adicionar");
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: "Celular", installmentAmount: 100, startNumber: 3, total: 10 }));
});

it("nova conta: sem nome não grava; com nome grava e avisa quem abriu", async () => {
  const onSave = jest.fn();
  mount(<AccountModal visible onClose={jest.fn()} onSave={onSave} />);
  await press("Salvar conta");
  expect(mockCreateAccount).not.toHaveBeenCalled();

  type("Ex: Carteira, Nubank, Poupança", " Inter ");
  await press("Salvar conta");
  expect(mockCreateAccount).toHaveBeenCalledWith("Inter", expect.any(String));
  expect(onSave).toHaveBeenCalledWith("Inter");
});

it("nova categoria: sem nome não grava; com nome grava e avisa quem abriu", async () => {
  const onSave = jest.fn();
  mount(<CategoryModal visible transactionType="expense" onClose={jest.fn()} onSave={onSave} />);
  await press("Salvar categoria");
  expect(mockCreateCategory).not.toHaveBeenCalled();

  type("Ex: Assinaturas", "Pets");
  await press("Salvar categoria");
  expect(mockCreateCategory).toHaveBeenCalledWith("Pets", expect.any(String), "expense");
  expect(onSave).toHaveBeenCalledWith("Pets", "expense");
});

it("nova categoria: dá para trocar o tipo; com o tipo travado, a escolha não aparece", async () => {
  const onSave = jest.fn();
  mount(<CategoryModal visible transactionType="expense" onClose={jest.fn()} onSave={onSave} />);
  await press("Receita");
  type("Ex: Assinaturas", "Freelas");
  await press("Salvar categoria");
  expect(onSave).toHaveBeenCalledWith("Freelas", "income");

  act(() => tree.update(<CategoryModal visible lockType transactionType="expense" onClose={jest.fn()} onSave={onSave} />));
  expect(screenText()).not.toContain("Receita");
});

it("assinatura: editar avisa do reajuste e a anual pede o mês", async () => {
  mount(<SubscriptionFormModal visible onClose={jest.fn()} onSave={jest.fn()} />);
  expect(screenText()).not.toContain("Mês (1 a 12)");
  await press("Anual");
  expect(screenText()).toContain("Mês (1 a 12)");
});
