import { DEFAULT_HISTORY_VIEW, EMPTY_HISTORY_FILTERS, type HistoryFilters } from "./historyFilters";
import {
  parseSavedAccount,
  parseSavedHistoryFilters,
  parseSavedHistoryView,
  parseSavedMonth,
  parseSavedYear,
  serializeAccount,
  serializeHistoryFilters,
  serializeHistoryView,
} from "./lastSelection";

describe("parseSavedMonth", () => {
  it("aceita só nomes de mês válidos", () => {
    expect(parseSavedMonth("Março")).toBe("Março");
    expect(parseSavedMonth(null)).toBeNull();
    expect(parseSavedMonth("")).toBeNull();
    expect(parseSavedMonth("março")).toBeNull();
    expect(parseSavedMonth("Smarch")).toBeNull();
  });
});

describe("parseSavedYear", () => {
  const years = ["2024", "2025", "2026"];

  it("aceita só anos que o seletor oferece", () => {
    expect(parseSavedYear("2025", years)).toBe("2025");
    expect(parseSavedYear("2019", years)).toBeNull();
    expect(parseSavedYear(null, years)).toBeNull();
  });
});

describe("conta salva", () => {
  const accounts = ["Conta principal", "Poupança"];

  it("nada salvo mantém o padrão; texto vazio é 'todas as contas'", () => {
    expect(parseSavedAccount(null, accounts)).toBeUndefined();
    expect(parseSavedAccount(serializeAccount(null), accounts)).toBeNull();
  });

  it("volta a conta com o nome cadastrado, sem diferenciar maiúsculas", () => {
    expect(parseSavedAccount(serializeAccount("Poupança"), accounts)).toBe("Poupança");
    expect(parseSavedAccount("poupança ", accounts)).toBe("Poupança");
  });

  it("conta que não existe mais volta para todas as contas", () => {
    expect(parseSavedAccount("Carteira", accounts)).toBeNull();
  });
});

describe("tipo e ordem salvos do Histórico", () => {
  it("ida e volta mantém os dois; opção desconhecida volta só ela ao padrão", () => {
    expect(parseSavedHistoryView(serializeHistoryView({ type: "expense", sort: "highest" }))).toEqual({ type: "expense", sort: "highest" });
    expect(parseSavedHistoryView(JSON.stringify({ type: "outro", sort: "oldest" }))).toEqual({ type: "all", sort: "oldest" });
  });

  it("nada salvo ou texto quebrado volta ao padrão", () => {
    for (const raw of [null, "", "{quebrado", "null", "42"]) expect(parseSavedHistoryView(raw)).toEqual(DEFAULT_HISTORY_VIEW);
  });
});

describe("filtros salvos do Histórico", () => {
  const filters: HistoryFilters = {
    minAmount: 10,
    maxAmount: 250.5,
    categories: ["Mercado", "Lazer"],
    accounts: ["Poupança"],
    period: { from: "01/01/2026", to: "31/03/2026" },
  };

  it("ida e volta mantém tudo", () => {
    expect(parseSavedHistoryFilters(serializeHistoryFilters(filters))).toEqual(filters);
    expect(parseSavedHistoryFilters(serializeHistoryFilters(EMPTY_HISTORY_FILTERS))).toEqual(EMPTY_HISTORY_FILTERS);
  });

  it("texto quebrado ou com formato errado volta para sem filtros", () => {
    expect(parseSavedHistoryFilters(null)).toEqual(EMPTY_HISTORY_FILTERS);
    expect(parseSavedHistoryFilters("{quebrado")).toEqual(EMPTY_HISTORY_FILTERS);
    expect(parseSavedHistoryFilters("42")).toEqual(EMPTY_HISTORY_FILTERS);
    expect(parseSavedHistoryFilters(JSON.stringify({ ...filters, minAmount: "10" }))).toEqual(EMPTY_HISTORY_FILTERS);
    expect(parseSavedHistoryFilters(JSON.stringify({ ...filters, categories: "Mercado" }))).toEqual(
      EMPTY_HISTORY_FILTERS,
    );
    expect(parseSavedHistoryFilters(JSON.stringify({ ...filters, period: { from: 1 } }))).toEqual(
      EMPTY_HISTORY_FILTERS,
    );
  });

  it("filtros que não passariam na validação não voltam", () => {
    expect(parseSavedHistoryFilters(JSON.stringify({ ...filters, minAmount: 300 }))).toEqual(EMPTY_HISTORY_FILTERS);
    expect(
      parseSavedHistoryFilters(JSON.stringify({ ...filters, period: { from: "31/03/2026", to: "01/01/2026" } })),
    ).toEqual(EMPTY_HISTORY_FILTERS);
  });

  it("salvo sem o campo de contas continua valendo, sem contas marcadas", () => {
    const withoutAccounts: Partial<HistoryFilters> = { ...filters };
    delete withoutAccounts.accounts;
    expect(parseSavedHistoryFilters(JSON.stringify(withoutAccounts))).toEqual({ ...filters, accounts: [] });
  });
});
