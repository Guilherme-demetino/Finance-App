import { clearLegacyPin, getLegacyPin, hasFinancialData } from "../database/security";
import { getStoredPin, savePin } from "../utils/security";
import { resolvePinState } from "./pinSetup";

jest.mock("../database/security", () => ({
  getLegacyPin: jest.fn(),
  clearLegacyPin: jest.fn(),
  hasFinancialData: jest.fn(),
}));
jest.mock("../utils/security", () => ({ getStoredPin: jest.fn(), savePin: jest.fn() }));
jest.mock("../utils/logger", () => ({ logError: jest.fn() }));

const stored = jest.mocked(getStoredPin);
const legacy = jest.mocked(getLegacyPin);
const hasData = jest.mocked(hasFinancialData);

beforeEach(() => {
  jest.resetAllMocks();
  stored.mockResolvedValue(null);
  legacy.mockResolvedValue(null);
  hasData.mockResolvedValue(false);
});

describe("resolvePinState", () => {
  it("sem PIN nem dados: primeiro acesso, cadastra", async () => {
    expect(await resolvePinState()).toEqual({ status: "create" });
  });

  it("com PIN salvo: pede o PIN", async () => {
    stored.mockResolvedValue("1234");
    hasData.mockResolvedValue(true);
    expect(await resolvePinState()).toEqual({ status: "ask", storedPin: "1234" });
  });

  it("sem PIN mas com dados: o PIN se perdeu, não é primeiro acesso", async () => {
    hasData.mockResolvedValue(true);
    expect(await resolvePinState()).toEqual({ status: "missing" });
  });

  it("PIN antigo do SQLite: move para o SecureStore e só então limpa", async () => {
    legacy.mockResolvedValue("4321");
    hasData.mockResolvedValue(true);
    expect(await resolvePinState()).toEqual({ status: "ask", storedPin: "4321" });
    expect(savePin).toHaveBeenCalledWith("4321");
    expect(clearLegacyPin).toHaveBeenCalled();
  });

  it("falha ao ler o PIN: avisa e nunca vira cadastro", async () => {
    stored.mockRejectedValue(new Error("falha"));
    expect(await resolvePinState()).toEqual({ status: "read-failed" });
  });

  it("falha ao conferir se há dados: também não vira cadastro", async () => {
    hasData.mockRejectedValue(new Error("falha"));
    expect(await resolvePinState()).toEqual({ status: "read-failed" });
  });

  it("falha ao mover o PIN antigo: não apaga o antigo nem vira cadastro", async () => {
    legacy.mockResolvedValue("4321");
    jest.mocked(savePin).mockRejectedValue(new Error("falha"));
    expect(await resolvePinState()).toEqual({ status: "read-failed" });
    expect(clearLegacyPin).not.toHaveBeenCalled();
  });
});
