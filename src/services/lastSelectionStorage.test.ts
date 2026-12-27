import { createAccount } from "../database/accounts";
import { getMeta, setMeta } from "../database/appMeta";
import { resetDatabase } from "../database/sqlite";
import { createSqlJsDatabase } from "../test/sqliteFake";
import { EMPTY_HISTORY_FILTERS, type HistoryFilters } from "../utils/history/historyFilters";
import {
  loadLastAccount,
  loadLastHistoryFilters,
  loadLastMonth,
  loadLastYear,
  resolveFormAccount,
  saveLastAccount,
  saveLastFormAccount,
  saveLastHistoryFilters,
  saveLastMonth,
  saveLastYear,
} from "./lastSelectionStorage";

/** Última escolha gravada e lida no SQLite de verdade (sql.js, em memória). */
const mockState: { db: unknown } = { db: null };
jest.mock("expo-sqlite", () => ({ openDatabaseSync: () => mockState.db }));

beforeAll(async () => {
  mockState.db = await createSqlJsDatabase();
});

beforeEach(async () => {
  await resetDatabase();
});

const filters: HistoryFilters = {
  minAmount: 50,
  maxAmount: null,
  categories: ["Mercado"],
  accounts: [],
  period: { from: "01/10/2026", to: "30/11/2026" },
};

describe("lastSelectionStorage", () => {
  it("sem nada salvo, nada volta (o app usa o padrão)", async () => {
    await expect(loadLastMonth()).resolves.toBeNull();
    await expect(loadLastYear(["2026"])).resolves.toBeNull();
    await expect(loadLastAccount()).resolves.toBeUndefined();
    await expect(loadLastHistoryFilters()).resolves.toBeNull();
  });

  it("grava e lê mês, ano, conta e filtros", async () => {
    await createAccount("Poupança", "#00ff00");
    await saveLastMonth("Março");
    await saveLastYear("2025");
    await saveLastAccount("Poupança");
    await saveLastHistoryFilters(filters);

    await expect(loadLastMonth()).resolves.toBe("Março");
    await expect(loadLastYear(["2024", "2025"])).resolves.toBe("2025");
    await expect(loadLastAccount()).resolves.toBe("Poupança");
    await expect(loadLastHistoryFilters()).resolves.toEqual(filters);
  });

  it("'todas as contas' também é lembrado", async () => {
    await saveLastAccount(null);
    await expect(loadLastAccount()).resolves.toBeNull();
  });

  it("a conta padrão vale mesmo sem estar cadastrada formalmente", async () => {
    await saveLastAccount("Conta principal");
    await expect(loadLastAccount()).resolves.toBe("Conta principal");
  });

  it("conta que não existe mais volta para todas as contas", async () => {
    await saveLastAccount("Carteira");
    await expect(loadLastAccount()).resolves.toBeNull();
  });

  it("conta do formulário: a em foco, senão a última usada, senão a padrão", async () => {
    await expect(resolveFormAccount(null)).resolves.toBe("Conta principal");
    await createAccount("Poupança", "#00ff00");
    await createAccount("Carteira", "#ff0000");
    await saveLastFormAccount("Carteira");
    await expect(resolveFormAccount(null)).resolves.toBe("Carteira");
    await expect(resolveFormAccount("Poupança")).resolves.toBe("Poupança");

    await saveLastFormAccount("Apagada");
    await expect(resolveFormAccount("Também apagada")).resolves.toBe("Conta principal");
  });

  it("limpar os filtros também é lembrado", async () => {
    await saveLastHistoryFilters(filters);
    await saveLastHistoryFilters(EMPTY_HISTORY_FILTERS);
    await expect(loadLastHistoryFilters()).resolves.toEqual(EMPTY_HISTORY_FILTERS);
  });

  it("'Zerar dados' esquece a última escolha, mas mantém o resto de app_meta", async () => {
    await saveLastMonth("Março");
    await saveLastHistoryFilters(filters);
    await setMeta("theme_mode", "light");
    await setMeta("last_seen_release", "42");

    await resetDatabase();

    await expect(loadLastMonth()).resolves.toBeNull();
    await expect(loadLastHistoryFilters()).resolves.toBeNull();
    await expect(getMeta("theme_mode")).resolves.toBe("light");
    await expect(getMeta("last_seen_release")).resolves.toBe("42");
  });
});
