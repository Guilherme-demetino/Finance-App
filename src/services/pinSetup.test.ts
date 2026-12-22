import { clearLegacyPin, getLegacyPin } from "../database/security";
import { getStoredPin, savePin } from "../utils/security";
import { resolvePinState } from "./pinSetup";

jest.mock("../database/security", () => ({ getLegacyPin: jest.fn(), clearLegacyPin: jest.fn() }));
jest.mock("../utils/security", () => ({ getStoredPin: jest.fn(), savePin: jest.fn() }));
jest.mock("../utils/logger", () => ({ logError: jest.fn() }));

const stored = jest.mocked(getStoredPin);
const legacy = jest.mocked(getLegacyPin);

beforeEach(() => {
  jest.resetAllMocks();
  stored.mockResolvedValue(null);
  legacy.mockResolvedValue(null);
});

describe("resolvePinState", () => {
  it("sem PIN nenhum: cadastra", async () => {
    expect(await resolvePinState(false)).toEqual({ isSettingUp: true });
  });

  it("com PIN salvo: pede o PIN", async () => {
    stored.mockResolvedValue("1234");
    expect(await resolvePinState(false)).toEqual({ storedPin: "1234", isSettingUp: false });
  });

  it("troca de PIN: pede um novo e lembra que já havia um", async () => {
    stored.mockResolvedValue("1234");
    expect(await resolvePinState(true)).toEqual({ hadExistingPin: true, isSettingUp: true });
  });

  it("PIN antigo do SQLite: move para o SecureStore e só então limpa", async () => {
    legacy.mockResolvedValue("4321");
    expect(await resolvePinState(false)).toEqual({ storedPin: "4321", isSettingUp: false });
    expect(savePin).toHaveBeenCalledWith("4321");
    expect(clearLegacyPin).toHaveBeenCalled();
  });

  it.each([false, true])("falha ao ler (troca = %s): avisa e nunca vira cadastro", async (isChangeFlow) => {
    stored.mockRejectedValue(new Error("falha"));
    expect(await resolvePinState(isChangeFlow)).toEqual({ isSettingUp: false, readFailed: true });
  });

  it("falha ao mover o PIN antigo: não apaga o antigo nem vira cadastro", async () => {
    legacy.mockResolvedValue("4321");
    jest.mocked(savePin).mockRejectedValue(new Error("falha"));
    expect(await resolvePinState(false)).toEqual({ isSettingUp: false, readFailed: true });
    expect(clearLegacyPin).not.toHaveBeenCalled();
  });
});
