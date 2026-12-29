import React from "react";
import { Text as RNText, TextInput, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import type { CreditCardRow, DebtRow, SavingsGoalRow } from "../../types";
import { formatCurrencyInput } from "../../utils/currency";
import { CardFormModal } from "../creditCards/CardFormModal";
import { PurchaseFormModal } from "../creditCards/PurchaseFormModal";
import { DebtModal } from "../debts/DebtModal";
import { SettleDebtModal } from "../debts/SettleDebtModal";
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

it("dívida: só salva com pessoa e valor", async () => {
  const onSave = jest.fn();
  mount(<DebtModal visible onClose={jest.fn()} onSave={onSave} formatCurrency={formatCurrencyInput} />);
  await press("Salvar");
  expect(onSave).not.toHaveBeenCalled();

  type("Ex: João", " Ana ");
  type("R$ 0,00", "15000");
  await press("Salvar");
  expect(onSave).toHaveBeenCalledWith({ person: "Ana", amount: 150, type: "lent", description: null, dueDate: null, paidAmount: 0 });
});

it("editar dívida: abre preenchida; o total não pode ficar abaixo do que já foi recebido", async () => {
  const onSave = jest.fn();
  const debt = { ...DEBT, description: "Almoço", due_date: "30/12/2026", paid_amount: 50 };
  mount(<DebtModal visible debt={debt} onClose={jest.fn()} onSave={onSave} formatCurrency={formatCurrencyInput} />);
  expect(screenText()).toContain("Editar dívida");
  expect(screenText()).not.toContain("Peguei emprestado");

  type("R$ 0,00", "5000");
  await press("Salvar alterações");
  expect(onSave).not.toHaveBeenCalled();
  expect(screenText()).toContain("maior que o que já foi recebido");

  type("R$ 0,00", "20000");
  await press("Salvar alterações");
  expect(onSave).toHaveBeenCalledWith({
    person: "João", amount: 200, type: "lent", description: "Almoço", dueDate: "30/12/2026", paidAmount: 50,
  });
});

describe("quitar dívida", () => {
  it("confirma na conta escolhida, e começa na padrão", async () => {
    const onConfirm = jest.fn();
    mount(<SettleDebtModal debt={DEBT} onCancel={jest.fn()} onConfirm={onConfirm} />);
    expect(screenText()).toMatch(/Receber de João: .*150,00/);
    await press("Confirmar");
    expect(onConfirm).toHaveBeenLastCalledWith("Conta principal", 150);
    await press("Poupança");
    await press("Confirmar");
    expect(onConfirm).toHaveBeenLastCalledWith("Poupança", 150);
  });

  it("aceita só uma parte do que falta, nunca zero nem a mais", async () => {
    const onConfirm = jest.fn();
    mount(<SettleDebtModal debt={{ ...DEBT, paid_amount: 50 }} onCancel={jest.fn()} onConfirm={onConfirm} />);
    expect(screenText()).toMatch(/Receber de João: .*100,00/);
    type("0,00", "10001");
    await press("Confirmar");
    type("0,00", "");
    await press("Confirmar");
    expect(onConfirm).not.toHaveBeenCalled();
    type("0,00", "3050");
    expect(screenText()).toMatch(/Ainda vão faltar .*69,50/);
    await press("Confirmar");
    expect(onConfirm).toHaveBeenCalledWith("Conta principal", 30.5);
  });

  it("outra dívida volta para a conta padrão; cancelar não confirma", async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const element = (debt: DebtRow | null) => <SettleDebtModal debt={debt} onCancel={onCancel} onConfirm={onConfirm} />;
    mount(element(DEBT));
    await press("Poupança");
    await press("Cancelar");
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    act(() => tree.update(element(null)));
    expect(tree.toJSON()).toBeNull();
    act(() => tree.update(element({ ...DEBT, id: 4, type: "borrowed" })));
    expect(screenText()).toContain("Pagar a João");
    await press("Confirmar");
    expect(onConfirm).toHaveBeenLastCalledWith("Conta principal", 150);
  });

  it("conta criada na hora já fica escolhida", async () => {
    const onConfirm = jest.fn();
    mount(<SettleDebtModal debt={DEBT} onCancel={jest.fn()} onConfirm={onConfirm} />);
    await press("Nova");
    type("Ex: Carteira, Nubank, Poupança", "Inter");
    await press("Salvar conta");
    expect(mockRefresh).toHaveBeenCalled();
    await press("Confirmar");
    expect(onConfirm).toHaveBeenLastCalledWith("Inter", 150);
  });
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
