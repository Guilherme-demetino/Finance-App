import React from "react";
import { act, create } from "react-test-renderer";

import type { DisplayTransaction } from "../types";
import {
  TransactionFormProvider,
  useTransactionActions,
  useTransactionForm,
} from "./TransactionFormContext";

const mockSaveTransaction = jest.fn();
const mockShowAlert = jest.fn();
const mockShowToast = jest.fn();
const mockFocus = { account: null as string | null };
const mockSaveLast = jest.fn();
const mockResolveAccount = jest.fn(async (focused: string | null) => focused ?? "Conta principal");

jest.mock("./PeriodContext", () => ({
  usePeriod: () => ({ selectedMonth: "Setembro", selectedYear: "2026" }),
  useToday: () => ({
    currentMonthNum: "09",
    currentYearStr: "2026",
    currentDay: "19",
  }),
}));
jest.mock("./TransactionsContext", () => ({
  useTransactionsMutations: () => ({ saveTransaction: mockSaveTransaction }),
}));
jest.mock("./AlertContext", () => ({
  useAlert: () => ({ showAlert: mockShowAlert, showToast: mockShowToast }),
}));
jest.mock("./AccountFilterContext", () => ({ useAccountFilter: () => ({ selectedAccount: mockFocus.account }) }));
jest.mock("../services/lastSelectionStorage", () => ({
  resolveFormAccount: (focused: string | null) => mockResolveAccount(focused),
  saveLastFormAccount: (account: string) => mockSaveLast(account),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

type Form = ReturnType<typeof useTransactionForm>;
type Actions = ReturnType<typeof useTransactionActions>;

function setup() {
  const seen = { form: null as Form | null, actions: null as Actions | null };
  const renders = { form: 0, actions: 0 };

  const FormConsumer = () => {
    seen.form = useTransactionForm();
    renders.form++;
    return null;
  };
  const ActionsConsumer = () => {
    seen.actions = useTransactionActions();
    renders.actions++;
    return null;
  };

  let root!: ReturnType<typeof create>;
  act(() => {
    root = create(
      <TransactionFormProvider>
        <FormConsumer />
        <ActionsConsumer />
      </TransactionFormProvider>,
    );
  });

  return { seen, renders, root };
}

const item: DisplayTransaction = {
  id: "7",
  description: "Padaria",
  amount: 12.5,
  type: "expense",
  date: "05/09/2026",
  category: "Alimentação",
  color: "#fff",
  icon: "cart-outline",
  recurrenceType: null,
  recurrenceGroupId: null,
  installmentNumber: null,
  installmentTotal: null,
};

describe("TransactionFormProvider", () => {
  beforeEach(() => jest.clearAllMocks());

  it("digitar no formulário não re-renderiza quem só usa as ações", () => {
    const { seen, renders } = setup();
    const before = renders.actions;

    act(() => seen.form!.setTransactionTitle("M"));
    act(() => seen.form!.setTransactionTitle("Me"));
    act(() => seen.form!.setTransactionAmount("1"));

    expect(seen.form!.transactionTitle).toBe("Me");
    expect(renders.form).toBeGreaterThan(1);
    expect(renders.actions).toBe(before);
  });

  it("nova transação abre com título e valor vazios, mesmo depois de uma edição", () => {
    const { seen } = setup();

    act(() => seen.actions!.handleOpenEditTransaction(item));
    expect(seen.form!.transactionTitle).toBe("Padaria");
    expect(seen.form!.editingTransactionId).toBe("7");
    expect(seen.form!.isTransactionModalOpen).toBe(true);

    act(() => seen.form!.setIsTransactionModalOpen(false));
    act(() => seen.actions!.openNewTransactionModal());

    expect(seen.form!.transactionTitle).toBe("");
    expect(seen.form!.transactionAmount).toBe("");
    expect(seen.form!.editingTransactionId).toBeNull();
    expect(seen.form!.transactionType).toBe("expense");
    expect(seen.form!.transactionDate).toBe("19/09/2026");
    expect(seen.form!.isTransactionModalOpen).toBe(true);
  });

  it("salva com os valores digitados e limpa o formulário", async () => {
    mockSaveTransaction.mockResolvedValue(undefined);
    const { seen } = setup();

    act(() => seen.actions!.openNewTransactionModal());
    act(() => {
      seen.form!.setTransactionType("income");
      seen.form!.setTransactionCategory("Salário");
      seen.form!.setTransactionTitle("Salário");
      seen.form!.setTransactionAmount("1.500,00");
    });
    await act(async () => {
      await seen.form!.handleSaveTransaction();
    });

    expect(mockSaveTransaction).toHaveBeenCalledWith(
      null,
      {
        amount: 1500,
        date: "19/09/2026",
        description: "Salário",
        type: "income",
        category: "Salário",
        account: "Conta principal",
        paid: true,
      },
      { kind: "single" },
    );
    expect(seen.form!.transactionTitle).toBe("");
    expect(seen.form!.isTransactionModalOpen).toBe(false);
  });

  it("a conta começa na última usada; a conta em foco no painel vem antes", async () => {
    mockSaveTransaction.mockResolvedValue(undefined);
    const { seen, root } = setup();
    const open = () => act(async () => seen.actions!.openNewTransactionModal());

    await open();
    act(() => {
      seen.form!.setTransactionTitle("Café");
      seen.form!.setTransactionAmount("5,00");
      seen.form!.setTransactionAccount("Carteira");
    });
    await act(async () => {
      await seen.form!.handleSaveTransaction();
    });
    expect(mockSaveLast).toHaveBeenCalledWith("Carteira");
    expect(mockShowToast).toHaveBeenCalledWith("Transação salva");
    expect(mockShowAlert).not.toHaveBeenCalled();

    mockResolveAccount.mockResolvedValueOnce("Carteira");
    await open();
    expect(seen.form!.transactionAccount).toBe("Carteira");

    // Apagada no meio-tempo: volta para a que o banco confirmar.
    mockResolveAccount.mockResolvedValueOnce("Conta principal");
    await open();
    expect(seen.form!.transactionAccount).toBe("Conta principal");
    act(() => root.unmount());

    mockFocus.account = "Poupança";
    const focused = setup();
    await act(async () => focused.seen.actions!.openNewTransactionModal());
    expect(focused.seen.form!.transactionAccount).toBe("Poupança");
    mockFocus.account = null;
  });

  it("a chave de paga acompanha a data até a pessoa mexer nela", () => {
    const { seen } = setup();
    act(() => seen.actions!.openNewTransactionModal());
    expect(seen.form!.transactionPaid).toBe(true);

    act(() => seen.form!.setTransactionDate("20/09/2026"));
    expect(seen.form!.transactionPaid).toBe(false);

    act(() => seen.form!.setTransactionPaid(true));
    act(() => seen.form!.setTransactionDate("25/09/2026"));
    expect(seen.form!.transactionPaid).toBe(true);

    // Um lançamento novo não herda a escolha do anterior.
    act(() => seen.actions!.openNewTransactionModal());
    act(() => seen.form!.setTransactionDate("25/09/2026"));
    expect(seen.form!.transactionPaid).toBe(false);
  });

  it("editar mostra a marca que a transação já tem, mesmo com a data no passado", () => {
    const { seen } = setup();
    act(() => seen.actions!.handleOpenEditTransaction({ ...item, paid: false }));
    expect(seen.form!.transactionPaid).toBe(false);
  });

  it("não salva sem título ou valor", async () => {
    const { seen } = setup();
    await act(async () => {
      await seen.form!.handleSaveTransaction();
    });
    expect(mockSaveTransaction).not.toHaveBeenCalled();
    expect(mockShowAlert).toHaveBeenCalledWith(
      "Atenção",
      "Preencha o título e o valor da transação.",
    );
  });
});
