import { ExpoRoot, Slot, router } from "expo-router";
import React from "react";
import { AppState, Text as NativeText, TouchableOpacity, type AppStateStatus } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { PinKeypad } from "../components/security/PinKeypad";
import { upsertUserName } from "../database/users";
import { resetDatabase } from "../database/sqlite";
import { useAppReset } from "../hooks/backup/dataTransfer/useAppReset";
import { createSqlJsDatabase } from "../test/sqliteFake";
import { Text } from "../theme";
import { getStoredPin } from "../utils/security";

// O projeto não carrega os tipos do Node: declara só o que este teste usa.
declare const __dirname: string;
const fs = jest.requireActual("fs") as { readdirSync(dir: string, options: { recursive: true }): string[] };

/**
 * O PIN contra links (`myapp://...`): o Expo Router de verdade, com o layout raiz, a boas-vindas,
 * o PIN e o pré-cadastro de verdade. As outras rotas são trocadas por um texto com o nome delas
 * (o que importa aqui é se abrem). A lista vem da pasta `src/app`: rota nova entra no teste sozinha.
 */
const mockState: { db: unknown } = { db: null };
const mockStore = new Map<string, string>();
const mockBiometric = { supported: false };
const mockLink: { initial: string | null; listeners: Set<(event: { url: string }) => void> } = {
  initial: null,
  listeners: new Set(),
};

jest.mock("expo-sqlite", () => ({ openDatabaseSync: () => mockState.db }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    mockStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    mockStore.delete(key);
  },
}));
jest.mock("expo-linking", () => ({
  ...jest.requireActual("expo-linking"),
  createURL: (target: string) => `myapp://${target}`,
  resolveScheme: () => "myapp",
  getLinkingURL: () => mockLink.initial,
  addEventListener: (_type: string, listener: (event: { url: string }) => void) => {
    mockLink.listeners.add(listener);
    return { remove: () => mockLink.listeners.delete(listener) };
  },
}));
jest.mock("expo-local-authentication", () => ({
  hasHardwareAsync: async () => mockBiometric.supported,
  isEnrolledAsync: async () => mockBiometric.supported,
  authenticateAsync: async () => ({ success: true }),
}));
jest.mock("expo-font", () => ({ ...jest.requireActual("expo-font"), useFonts: () => [true, null] }));
jest.mock("expo-system-ui", () => ({ setBackgroundColorAsync: async () => {} }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("react-native-reanimated", () => jest.requireActual("../test/reanimatedMock"));
jest.mock("../components/common/CustomAlert", () => ({ CustomAlert: () => null }));
jest.mock("../context/AlertContext", () => ({ useAlert: () => ({ showAlert: jest.fn() }) }));
jest.mock("../services/notifications/budgetAlerts", () => ({ resetBudgetAlertState: async () => {} }));
jest.mock("../services/notifications/budgetAlertsDeps", () => ({ realBudgetAlertDeps: {} }));
jest.mock("../services/notifications/dueReminders", () => ({ syncDueReminders: async () => {} }));
jest.mock("../services/notifications/dueRemindersDeps", () => ({ realDueReminderDeps: {} }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
process.env.EXPO_ROUTER_IMPORT_MODE = "sync";
jest.setTimeout(30_000);

const ALL_ROUTES = fs
  .readdirSync(`${__dirname}/../app`, { recursive: true })
  .map((file) => file.replace(/\\/g, "/"))
  .filter((file) => file.endsWith(".tsx") && !file.includes(".test."))
  .map((file) => file.replace(/\.tsx$/, ""));
const REAL_ROUTES = ["_layout", "index", "security", "onboarding"];
const PROTECTED_ROUTES = ALL_ROUTES.filter((route) => !REAL_ROUTES.includes(route) && !route.endsWith("_layout"));

let reset: ReturnType<typeof useAppReset>;

const mockScreens: Record<string, React.ComponentType> = {};
for (const route of PROTECTED_ROUTES) {
  mockScreens[route] = function StubScreen() {
    const value = useAppReset();
    React.useEffect(() => {
      reset = value;
    });
    return <NativeText>{`tela:${route}`}</NativeText>;
  };
}

function loadRoute(id: string) {
  const route = id.replace(/^\.\//, "").replace(/\.tsx$/, "");
  switch (route) {
    case "_layout":
      return jest.requireActual("../app/_layout");
    case "index":
      return jest.requireActual("../app/index");
    case "security":
      return jest.requireActual("../app/security");
    case "onboarding":
      return jest.requireActual("../app/onboarding");
    case "dashboard/_layout":
      return { default: Slot };
    default:
      return { default: mockScreens[route] };
  }
}
const context = Object.assign(loadRoute, {
  keys: () => ALL_ROUTES.map((route) => `./${route}.tsx`),
  resolve: (id: string) => id,
  id: "0",
});

let tree: ReactTestRenderer | null = null;
let clockOffset = 0;
let appStateListeners: ((state: AppStateStatus) => void)[] = [];

const settle = (ms = 40) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

/** Abre o app do zero, pelo ícone (sem link) ou por um link. */
async function openApp(link: string | null = null) {
  mockLink.initial = link;
  await act(async () => {
    tree = create(<ExpoRoot context={context as never} />);
  });
  await settle(80);
}

/** Link recebido com o app já aberto. */
async function openLink(url: string) {
  await act(async () => {
    mockLink.listeners.forEach((listener) => listener({ url }));
  });
  await settle();
}

async function emitAppState(state: AppStateStatus) {
  await act(async () => {
    [...appStateListeners].forEach((listener) => listener(state));
  });
}

/** Sai do app por um tempo e volta; `link` chega antes do "active", como no Android. */
async function leaveFor(ms: number, link?: string) {
  await emitAppState("background");
  clockOffset += ms;
  if (link) await openLink(link);
  await emitAppState("active");
  await settle();
}

const screenText = () =>
  [...tree!.root.findAllByType(NativeText), ...tree!.root.findAllByType(Text)]
    .map((node) => [node.props.children].flat().join(""))
    .join(" | ");

async function press(label: string) {
  const button = tree!.root
    .findAllByType(TouchableOpacity)
    .find((node) => node.findAllByType(Text).some((text) => text.props.children === label));
  if (!button) throw new Error(`botão "${label}" não encontrado em: ${screenText()}`);
  await act(async () => {
    button.props.onPress();
  });
}

async function typePin(pin: string) {
  for (const digit of pin) await press(digit);
  await settle();
}

const EXPECT_LOCKED = "Digite seu PIN";
const EXPECT_NEW_PIN = "Crie seu PIN de Segurança";

async function openUnlocked() {
  await openApp();
  await typePin("1234");
  expect(screenText()).toContain("tela:dashboard/index");
}

beforeAll(async () => {
  mockState.db = await createSqlJsDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  await upsertUserName("Ana");
  mockStore.clear();
  mockStore.set("finance_app_pin", "1234");
  mockBiometric.supported = false;
  clockOffset = 0;
  appStateListeners = [];
  const realNow = Date.now.bind(Date);
  jest.spyOn(Date, "now").mockImplementation(() => realNow() + clockOffset);
  jest.spyOn(AppState, "addEventListener").mockImplementation((type, listener) => {
    if (type === "change") appStateListeners.push(listener as (state: AppStateStatus) => void);
    return {
      remove: () => {
        appStateListeners = appStateListeners.filter((item) => item !== listener);
      },
    } as never;
  });
});

afterEach(() => {
  act(() => tree?.unmount());
  tree = null;
  jest.restoreAllMocks();
});

const toLink = (route: string) => `myapp://${route.replace(/\/index$/, "")}`;

describe("links com o app bloqueado", () => {
  it("a lista de rotas protegidas foi lida da pasta", () => {
    expect(PROTECTED_ROUTES).toEqual(expect.arrayContaining(["dashboard/index", "dashboard/history", "trash"]));
  });

  it.each([...PROTECTED_ROUTES, "onboarding"])("abrir o app por link em %s pede o PIN", async (route) => {
    await openApp(toLink(route));
    expect(screenText()).toContain(EXPECT_LOCKED);
    expect(screenText()).not.toContain("tela:");
  });

  it.each([...PROTECTED_ROUTES, "onboarding"])("link em %s com a tela de PIN aberta não passa", async (route) => {
    await openApp();
    await openLink(toLink(route));
    expect(screenText()).toContain(EXPECT_LOCKED);
    expect(screenText()).not.toContain("tela:");
  });

  it("link de troca de PIN pede o PIN atual e não grava outro por cima", async () => {
    await openApp("myapp://security?mode=change");
    expect(screenText()).toContain(EXPECT_LOCKED);
    expect(screenText()).not.toContain(EXPECT_NEW_PIN);

    await typePin("9999");
    await expect(getStoredPin()).resolves.toBe("1234");
    expect(screenText()).not.toContain("tela:");

    await typePin("1234");
    expect(screenText()).toContain("tela:dashboard/index");
  });

  it("link de troca de PIN com a tela de PIN já aberta também não", async () => {
    await openApp();
    await openLink("myapp://security?mode=change");
    expect(screenText()).not.toContain(EXPECT_NEW_PIN);
    await typePin("9999");
    await expect(getStoredPin()).resolves.toBe("1234");
  });
});

describe("fluxos normais", () => {
  it("PIN certo entra, e aí os links abrem as telas", async () => {
    await openUnlocked();
    await openLink("myapp://trash");
    expect(screenText()).toContain("tela:trash");
  });

  it("a digital entra", async () => {
    mockBiometric.supported = true;
    await openApp();
    await act(async () => {
      tree!.root.findByType(PinKeypad).props.onBiometric();
    });
    await settle();
    expect(screenText()).toContain("tela:dashboard/index");
  });

  it("toque no widget (myapp:///) pede o PIN e entra", async () => {
    await openApp("myapp:///");
    expect(screenText()).toContain(EXPECT_LOCKED);
    await typePin("1234");
    expect(screenText()).toContain("tela:dashboard/index");
  });

  it("toque no widget com o app já aberto leva ao PIN, e o PIN entra", async () => {
    await openUnlocked();
    await openLink("myapp:///");
    await typePin("1234");
    expect(screenText()).toContain("tela:dashboard/index");
  });

  it("trocar o PIN pelo menu funciona, e o novo passa a valer", async () => {
    await openUnlocked();
    await act(async () => reset.handleChangePIN());
    await settle();
    expect(screenText()).toContain("Digite seu PIN atual");
    await typePin("1234");
    expect(screenText()).toContain(EXPECT_NEW_PIN);
    await typePin("5678");
    await settle(1100);
    await expect(getStoredPin()).resolves.toBe("5678");
    expect(screenText()).toContain("tela:dashboard/index");
  });

  it("primeiro acesso: nome, PIN, pré-cadastro (sem travar ao sair) e dashboard", async () => {
    await resetDatabase();
    mockStore.clear();
    await openApp("myapp://dashboard");
    expect(screenText()).toContain("Como devemos te chamar?");
    await act(async () => router.replace("/security"));
    await settle();
    expect(screenText()).toContain(EXPECT_NEW_PIN);
    await typePin("4321");
    await settle(1100);
    expect(screenText()).toContain("PASSO 1 DE 4");

    await leaveFor(120_000);
    expect(screenText()).toContain("PASSO 1 DE 4");

    await press("Pular");
    await settle();
    expect(screenText()).toContain("tela:dashboard/index");

    // Terminado o pré-cadastro, a trava de 1 minuto passa a valer.
    await leaveFor(61_000);
    expect(screenText()).toContain(EXPECT_LOCKED);
  });

  it("zerar o app volta para a boas-vindas e bloqueia de novo", async () => {
    await openUnlocked();
    await act(async () => reset.confirmWipeData());
    await settle(80);
    expect(screenText()).toContain("Como devemos te chamar?");
    await openLink("myapp://dashboard");
    expect(screenText()).not.toContain("tela:");
    expect(screenText()).toContain("Como devemos te chamar?");
  });
});

/**
 * No Android, sair com o "voltar" fecha a tela mas não o processo, e abrir de novo logo em seguida monta o app antes de a
 * tela antiga sair. A fila do `router` é uma só: a antiga pode consumir (e descartar) a navegação da nova.
 */
describe("app aberto de novo pelo widget antes de a tela antiga sair", () => {
  const env = process.env as { NODE_ENV?: string };
  const originalEnv = env.NODE_ENV;
  // Em desenvolvimento o Expo Router lança um erro ao descartar a navegação; no app instalado, descarta calado.
  beforeEach(() => {
    env.NODE_ENV = "production";
  });
  afterEach(() => {
    env.NODE_ENV = originalEnv;
  });

  it("pede o PIN, e não o nome como se fosse o primeiro acesso", async () => {
    await openApp("myapp:///");
    await typePin("1234");
    const old = tree!;

    await openApp("myapp:///");
    expect(screenText()).not.toContain("Como devemos te chamar?");
    act(() => old.unmount());
    await settle(700);

    expect(screenText()).toContain(EXPECT_LOCKED);
    await typePin("1234");
    expect(screenText()).toContain("tela:dashboard/index");
  });

  it("desbloquear antes de a antiga sair também chega ao dashboard", async () => {
    mockBiometric.supported = true;
    await openApp("myapp:///");
    await typePin("1234");
    const old = tree!;

    await openApp("myapp://security");
    await act(async () => {
      tree!.root.findByType(PinKeypad).props.onBiometric();
    });
    await settle();
    act(() => old.unmount());
    await settle(700);
    expect(screenText()).toContain("tela:dashboard/index");
  });
});

describe("volta ao app", () => {
  it("menos de 1 minuto fora não trava", async () => {
    await openUnlocked();
    await leaveFor(30_000);
    expect(screenText()).toContain("tela:dashboard/index");
  });

  it("1 minuto ou mais fora pede o PIN, e nem o voltar nem links passam", async () => {
    await openUnlocked();
    await act(async () => router.push("/trash"));
    await settle();
    await leaveFor(61_000);
    expect(screenText()).toContain(EXPECT_LOCKED);
    expect(screenText()).not.toContain("tela:");
    expect(router.canGoBack()).toBe(false);

    await openLink("myapp://dashboard");
    expect(screenText()).toContain(EXPECT_LOCKED);
    expect(screenText()).not.toContain("tela:");

    await typePin("1234");
    expect(screenText()).toContain("tela:dashboard/index");
  });

  it.each(["myapp:///", "myapp://onboarding", "myapp://security", "myapp://dashboard", "myapp://security?mode=change"])(
    "voltar depois de 1 minuto pelo link %s não escapa da trava",
    async (link) => {
      await openUnlocked();
      await leaveFor(61_000, link);
      await openLink("myapp://dashboard");
      expect(screenText()).toContain(EXPECT_LOCKED);
      expect(screenText()).not.toContain(EXPECT_NEW_PIN);
      expect(screenText()).not.toContain("tela:");
    },
  );

  it("com a troca de PIN aberta, 1 minuto fora volta a pedir o PIN atual", async () => {
    await openUnlocked();
    await act(async () => reset.handleChangePIN());
    await settle();
    await typePin("1234");
    expect(screenText()).toContain(EXPECT_NEW_PIN);
    await leaveFor(61_000);
    expect(screenText()).toContain(EXPECT_LOCKED);
    expect(screenText()).not.toContain("PIN atual");
    expect(screenText()).not.toContain(EXPECT_NEW_PIN);
    await typePin("1234");
    expect(screenText()).toContain("tela:dashboard/index");
  });

  it("app remontado no mesmo processo começa bloqueado", async () => {
    await openUnlocked();
    act(() => tree!.unmount());
    await openApp("myapp://dashboard");
    expect(screenText()).toContain(EXPECT_LOCKED);
  });
});
