import React from "react";
import { AppState, Text, TouchableOpacity, type AppStateStatus } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { AppButton } from "../components/common/AppButton";
import { PinKeypad } from "../components/security/PinKeypad";
import { getAppLockStatus, setAppLockStatus } from "../services/appLock";
import SecurityScreen from "./security";

const mockStore = new Map<string, string>();
const mockReplace = jest.fn();
const mockRead = { fails: false };
const mockBiometric = { supported: false, success: true, level: 3 };
const mockAuthenticate = jest.fn();
const mockRoute: { mode?: string } = {};
const mockData = { exists: false };
const mockClock = { now: 0 };
const mockAlert: { props: { title: string; message: string } | null } = {
  props: null,
};

jest.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => {
    if (mockRead.fails) throw new Error("falha ao ler");
    return mockStore.get(key) ?? null;
  },
  setItemAsync: async (key: string, value: string) => {
    mockStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    mockStore.delete(key);
  },
}));
jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace }),
  useLocalSearchParams: () => mockRoute,
}));
jest.mock("expo-local-authentication", () => ({
  hasHardwareAsync: async () => mockBiometric.supported,
  isEnrolledAsync: async () => mockBiometric.supported,
  getEnrolledLevelAsync: async () => mockBiometric.level,
  authenticateAsync: async (options: unknown) => {
    mockAuthenticate(options);
    return { success: mockBiometric.success };
  },
  SecurityLevel: { NONE: 0 },
}));
jest.mock("../utils/monotonicClock", () => ({ monotonicNow: () => mockClock.now }));
jest.mock("../database/security", () => ({
  getLegacyPin: async () => null,
  clearLegacyPin: async () => {},
  hasFinancialData: async () => mockData.exists,
}));
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../components/common/CustomAlert", () => ({
  CustomAlert: (props: { title: string; message: string }) => {
    mockAlert.props = props;
    return null;
  },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

// A primeira execução a frio compila a tela e o React Native; sem folga, o primeiro teste pode estourar.
jest.setTimeout(20_000);

const PIN_KEY = "finance_app_pin";
const LOCKOUT_KEY = "finance_app_pin_lockout";

// Telas montadas no teste: desmontadas no fim, para o contador de bloqueio não seguir rodando.
const mounted: ReactTestRenderer[] = [];

async function mountScreen(): Promise<ReactTestRenderer> {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(<SecurityScreen />);
  });
  mounted.push(tree);
  return tree;
}

/** Digita os quatro dígitos, tecla por tecla, como o usuário. */
async function typePin(tree: ReactTestRenderer, pin: string) {
  for (const digit of pin) {
    const key = tree.root
      .findAllByType(TouchableOpacity)
      .find((node) => {
        const label = node.findAllByType(Text)[0];
        return label?.props.children === digit;
      });
    if (!key) throw new Error(`tecla ${digit} não encontrada`);
    await act(async () => {
      key.props.onPress();
    });
  }
}

function screenText(tree: ReactTestRenderer): string {
  return tree.root
    .findAllByType(Text)
    .map((node) => [node.props.children].flat().join(""))
    .join(" | ");
}

async function pressButton(tree: ReactTestRenderer, label: string) {
  const button = tree.root.findAllByType(AppButton).find((node) => node.props.label === label);
  if (!button) throw new Error(`botão ${label} não encontrado`);
  await act(async () => {
    button.props.onPress();
  });
}

const waitSuccess = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1100));
  });

describe("tela de PIN: bloqueio por tentativas erradas", () => {
  // Relógio controlado: anda só quando o teste manda.
  /** Passa o tempo e espera o contador da tela (que confere a cada 500 ms) perceber. */
  async function advanceClock(ms: number) {
    mockClock.now += ms;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 700));
    });
  }

  beforeEach(() => {
    mockStore.clear();
    mockStore.set(PIN_KEY, "1234");
    mockReplace.mockClear();
    mockAlert.props = null;
    mockClock.now = 1_000_000;
  });

  afterEach(() => {
    act(() => {
      mounted.splice(0).forEach((tree) => tree.unmount());
    });
    jest.restoreAllMocks();
  });

  it("PIN certo entra no dashboard", async () => {
    const tree = await mountScreen();
    await typePin(tree, "1234");
    expect(mockReplace).toHaveBeenCalledWith("/dashboard");
  });

  it("avisa quantas tentativas restam e só bloqueia no 5º erro", async () => {
    const tree = await mountScreen();

    await typePin(tree, "0000");
    expect(mockAlert.props?.message).toBe(
      "Restam 4 tentativas antes de um bloqueio temporário.",
    );
    await typePin(tree, "0000");
    await typePin(tree, "0000");
    await typePin(tree, "0000");
    expect(mockAlert.props?.message).toBe(
      "Restam 1 tentativa antes de um bloqueio temporário.",
    );
    expect(screenText(tree)).not.toContain("Muitas tentativas");

    await typePin(tree, "0000");
    expect(mockAlert.props?.message).toBe(
      "Por segurança, o PIN ficou bloqueado por 30 segundos.",
    );
    expect(screenText(tree)).toContain("Muitas tentativas incorretas");
    expect(screenText(tree)).toContain("0:30");
  });

  it("bloqueado, nem o PIN certo entra", async () => {
    const tree = await mountScreen();
    for (let i = 0; i < 5; i++) await typePin(tree, "0000");

    await typePin(tree, "1234");

    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("o bloqueio sobrevive a fechar e abrir o app", async () => {
    const first = await mountScreen();
    for (let i = 0; i < 5; i++) await typePin(first, "0000");
    expect(JSON.parse(mockStore.get(LOCKOUT_KEY)!).failures).toBe(5);
    act(() => first.unmount());
    mounted.splice(mounted.indexOf(first), 1);

    const reopened = await mountScreen();
    expect(screenText(reopened)).toContain("Muitas tentativas incorretas");

    await typePin(reopened, "1234");
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("depois do tempo o teclado volta e o PIN certo zera a contagem", async () => {
    const tree = await mountScreen();
    for (let i = 0; i < 5; i++) await typePin(tree, "0000");
    expect(screenText(tree)).toContain("Muitas tentativas");

    await advanceClock(31_000);
    expect(screenText(tree)).not.toContain("Muitas tentativas");

    await typePin(tree, "1234");
    expect(mockReplace).toHaveBeenCalledWith("/dashboard");
    expect(mockStore.has(LOCKOUT_KEY)).toBe(false);
  });

  it("adiantar a hora do celular não libera o teclado, nem reabrindo o app", async () => {
    const tree = await mountScreen();
    for (let i = 0; i < 5; i++) await typePin(tree, "0000");

    const tomorrow = Date.now() + 24 * 3600 * 1000;
    jest.spyOn(Date, "now").mockImplementation(() => tomorrow);
    await advanceClock(0);
    expect(screenText(tree)).toContain("0:30");

    const reopened = await mountScreen();
    await typePin(reopened, "1234");
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("errar de novo depois do bloqueio bloqueia por mais tempo", async () => {
    const tree = await mountScreen();
    for (let i = 0; i < 5; i++) await typePin(tree, "0000");

    await advanceClock(31_000);

    await typePin(tree, "0000");
    expect(mockAlert.props?.message).toBe(
      "Por segurança, o PIN ficou bloqueado por 1 minuto.",
    );
  });
});

describe("tela de PIN: falha ao ler o PIN salvo", () => {
  beforeEach(() => {
    mockStore.clear();
    mockStore.set(PIN_KEY, "1234");
    mockReplace.mockClear();
    mockRead.fails = true;
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    act(() => {
      mounted.splice(0).forEach((tree) => tree.unmount());
    });
    mockRead.fails = false;
    mockBiometric.supported = false;
    jest.restoreAllMocks();
  });

  it("mostra o erro, sem teclado e sem deixar criar outro PIN", async () => {
    const tree = await mountScreen();

    expect(screenText(tree)).toContain("Não foi possível ler seu PIN");
    expect(screenText(tree)).not.toContain("Crie seu PIN");
    await expect(typePin(tree, "9999")).rejects.toThrow("não encontrada");
    expect(mockStore.get(PIN_KEY)).toBe("1234");
  });

  it("'Tentar de novo' continua no erro enquanto falha e depois pede o PIN de sempre", async () => {
    const tree = await mountScreen();
    await pressButton(tree, "Tentar de novo");
    expect(screenText(tree)).toContain("Não foi possível ler seu PIN");

    mockRead.fails = false;
    await pressButton(tree, "Tentar de novo");
    expect(screenText(tree)).toContain("Digite seu PIN");

    await typePin(tree, "1234");
    expect(mockReplace).toHaveBeenCalledWith("/dashboard");
  });

  it("depois de tentar de novo, o bloqueio por tentativas erradas continua valendo", async () => {
    mockStore.set(LOCKOUT_KEY, JSON.stringify({ failures: 5, lockedUntil: mockClock.now + 30_000 }));
    const tree = await mountScreen();
    mockRead.fails = false;
    await pressButton(tree, "Tentar de novo");

    expect(screenText(tree)).toContain("Muitas tentativas incorretas");
    await typePin(tree, "1234");
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("com digital cadastrada, dá para entrar por ela", async () => {
    mockBiometric.supported = true;
    const tree = await mountScreen();
    await pressButton(tree, "Entrar com a digital");
    expect(mockReplace).toHaveBeenCalledWith("/dashboard");
  });
});

describe("tela de PIN: digital, troca e PIN perdido", () => {
  beforeEach(() => {
    mockStore.clear();
    mockReplace.mockClear();
    mockAuthenticate.mockClear();
    mockAlert.props = null;
    mockBiometric.success = true;
    mockBiometric.level = 3;
    setAppLockStatus("locked");
  });

  afterEach(() => {
    act(() => {
      mounted.splice(0).forEach((tree) => tree.unmount());
    });
    mockBiometric.supported = false;
    mockData.exists = false;
    delete mockRoute.mode;
    setAppLockStatus("locked");
    jest.restoreAllMocks();
  });

  const pressBiometric = (tree: ReactTestRenderer) =>
    act(async () => {
      tree.root.findByType(PinKeypad).props.onBiometric();
    });

  async function openChange() {
    mockStore.set(PIN_KEY, "1234");
    mockRoute.mode = "change";
    setAppLockStatus("unlocked");
    return mountScreen();
  }

  it("a digital não aceita a senha do celular no lugar dela", async () => {
    mockStore.set(PIN_KEY, "1234");
    mockBiometric.supported = true;
    await pressBiometric(await mountScreen());
    expect(mockAuthenticate).toHaveBeenCalledWith(expect.objectContaining({ disableDeviceFallback: true }));
    expect(mockReplace).toHaveBeenCalledWith("/dashboard");
  });

  it("trocar: pede o PIN atual, e só depois grava o novo", async () => {
    const tree = await openChange();
    expect(screenText(tree)).toContain("Digite seu PIN atual");

    await typePin(tree, "9999");
    expect(mockStore.get(PIN_KEY)).toBe("1234");
    expect(mockAlert.props?.title).toBe("PIN incorreto");

    await typePin(tree, "1234");
    expect(screenText(tree)).toContain("Crie seu PIN");
    expect(mockReplace).not.toHaveBeenCalled();

    await typePin(tree, "5678");
    await waitSuccess();
    expect(mockStore.get(PIN_KEY)).toBe("5678");
    expect(mockReplace).toHaveBeenCalledWith("/dashboard");
  });

  it("trocar: errar o PIN atual também bloqueia", async () => {
    const tree = await openChange();
    for (let i = 0; i < 5; i++) await typePin(tree, "0000");
    await typePin(tree, "1234");
    expect(screenText(tree)).toContain("Muitas tentativas incorretas");
    expect(screenText(tree)).not.toContain("Crie seu PIN");
  });

  it("trocar: a digital vale no lugar do PIN atual (para quem o esqueceu)", async () => {
    mockBiometric.supported = true;
    const tree = await openChange();
    await pressBiometric(tree);
    expect(screenText(tree)).toContain("Crie seu PIN");
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("PIN perdido com dados: não cria outro sem confirmar o dono do celular", async () => {
    mockData.exists = true;
    mockBiometric.success = false;
    const tree = await mountScreen();
    expect(screenText(tree)).toContain("Seu PIN não está neste celular");
    await expect(typePin(tree, "9999")).rejects.toThrow("não encontrada");

    await pressButton(tree, "Confirmar e criar PIN");
    expect(screenText(tree)).not.toContain("Crie seu PIN");

    mockBiometric.success = true;
    await pressButton(tree, "Confirmar e criar PIN");
    await typePin(tree, "5678");
    await waitSuccess();
    expect(mockStore.get(PIN_KEY)).toBe("5678");
    expect(getAppLockStatus()).toBe("unlocked");
    expect(mockReplace).toHaveBeenCalledWith("/dashboard");
    expect(mockReplace).not.toHaveBeenCalledWith("/onboarding");
  });

  it("PIN perdido em celular sem bloqueio de tela: explica e não libera", async () => {
    mockData.exists = true;
    mockBiometric.level = 0;
    const tree = await mountScreen();
    await pressButton(tree, "Confirmar e criar PIN");
    expect(mockAlert.props?.title).toBe("Celular sem bloqueio de tela");
    expect(mockAuthenticate).not.toHaveBeenCalled();
    expect(screenText(tree)).not.toContain("Crie seu PIN");
  });

  it("PIN perdido: sair do app depois de confirmar pede a confirmação de novo", async () => {
    const listeners: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
      listeners.push(listener as (state: AppStateStatus) => void);
      return { remove: () => {} } as never;
    });
    mockData.exists = true;
    const tree = await mountScreen();
    await pressButton(tree, "Confirmar e criar PIN");
    expect(screenText(tree)).toContain("Crie seu PIN");
    await act(async () => listeners.forEach((listener) => listener("background")));
    expect(screenText(tree)).toContain("Seu PIN não está neste celular");
  });
});
