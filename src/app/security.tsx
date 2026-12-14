import { Ionicons } from "@expo/vector-icons";
import * as LocalAuthentication from "expo-local-authentication";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { CustomAlert } from "../components/CustomAlert";
import { clearLegacyPin, getLegacyPin } from "../database/security";
import { logError } from "../utils/logger";
import {
  attemptsBeforeFirstLock,
  describeDuration,
  EMPTY_LOCKOUT,
  formatCountdown,
  lockDurationMs,
  registerFailure,
  remainingLockMs,
  type LockoutState,
} from "../utils/pinLockout";
import {
  clearLockoutState,
  getLockoutState,
  getStoredPin,
  savePin,
  saveLockoutState,
} from "../utils/security";
import { Text, makeStyles, useTheme } from "../theme";

// Fora do componente: o lint do React Compiler não aceita chamar Date.now() direto dentro dos handlers.
const nowMs = () => Date.now();

interface PinState {
  isSettingUp: boolean;
  storedPin?: string;
  hadExistingPin?: boolean;
}

/** Decide se a tela cadastra um PIN novo ou pede o já existente (migrando o PIN legado, se houver). */
async function resolvePinState(isChangeFlow: boolean): Promise<PinState> {
  try {
    const existingPin = await getStoredPin();

    if (isChangeFlow) {
      // Troca de PIN: o usuário já está autenticado, sempre pede um novo.
      return { hadExistingPin: !!existingPin, isSettingUp: true };
    }

    if (existingPin) return { storedPin: existingPin, isSettingUp: false };

    // Migração: PIN antigo pode existir em texto puro no SQLite
    // (versão anterior, antes do expo-secure-store). Move para o
    // SecureStore e limpa o registro legado.
    const legacyPin = await getLegacyPin();
    if (legacyPin) {
      await savePin(legacyPin);
      await clearLegacyPin();
      return { storedPin: legacyPin, isSettingUp: false };
    }
    return { isSettingUp: true };
  } catch (error) {
    logError("Erro ao verificar PIN:", error);
    return { isSettingUp: true };
  }
}

export default function SecurityScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const isChangeFlow = mode === "change";
  const [pin, setPin] = useState("");
  const [storedPin, setStoredPin] = useState<string | null>(null);
  const [isSettingUp, setIsSettingUp] = useState(false);
  // Só é possível estar em isSettingUp com um PIN já existente através do
  // fluxo de troca (o cadastro inicial nunca chega em isSettingUp tendo
  // um PIN salvo). Usar isso pro botão de voltar em vez do parâmetro de
  // rota evita depender de o "mode=change" sobreviver à navegação.
  const [hadExistingPin, setHadExistingPin] = useState(false);
  const [isBiometricSupported, setIsBiometricSupported] = useState(false);
  // Bloqueio progressivo depois de PINs errados seguidos (só vale para digitar o PIN, não para cadastrar).
  const [lockout, setLockout] = useState<LockoutState>(EMPTY_LOCKOUT);
  const [now, setNow] = useState(nowMs);
  const lockRemainingMs = isSettingUp ? 0 : remainingLockMs(lockout, now);
  const isLocked = lockRemainingMs > 0;

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");

  const showAlert = (title: string, message: string) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVisible(true);
  };

  const handleBiometricAuth = async () => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Desbloqueie o Meu Finanças",
        fallbackLabel: "Usar PIN",
      });

      if (result.success) {
        // A biometria é do sistema (que tem os próprios limites) e vale como desbloqueio.
        await clearLockoutState();
        router.replace("/dashboard");
      }
    } catch (error) {
      logError("Erro na biometria:", error);
    }
  };

  useEffect(() => {
    let cancelled = false;

    resolvePinState(isChangeFlow).then((state) => {
      if (cancelled) return;
      if (state.hadExistingPin !== undefined) setHadExistingPin(state.hadExistingPin);
      if (state.storedPin !== undefined) setStoredPin(state.storedPin);
      setIsSettingUp(state.isSettingUp);
    });

    getLockoutState().then((state) => {
      if (cancelled) return;
      setLockout(state);
      setNow(nowMs());
    });

    Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]).then(([compatible, enrolled]) => {
      if (!cancelled) setIsBiometricSupported(compatible && enrolled);
    });

    return () => {
      cancelled = true;
    };
    // isChangeFlow vem da rota e não muda durante a vida da tela: roda só na montagem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Enquanto bloqueado, faz o contador regressivo andar e libera o teclado no fim.
  useEffect(() => {
    if (lockout.lockedUntil <= nowMs()) return;

    const timer = setInterval(() => {
      const current = nowMs();
      setNow(current);
      if (current >= lockout.lockedUntil) clearInterval(timer);
    }, 500);
    return () => clearInterval(timer);
  }, [lockout.lockedUntil]);

  const handlePressNumber = (num: string) => {
    if (isLocked) return;
    if (pin.length < 4) {
      const newPin = pin + num;
      setPin(newPin);

      if (newPin.length === 4) {
        processPin(newPin);
      }
    }
  };

  const handleDelete = () => {
    setPin((prev) => prev.slice(0, -1));
  };

  const processPin = async (enteredPin: string) => {
    try {
      if (isSettingUp) {
        await savePin(enteredPin);

        showAlert("Sucesso", "PIN de segurança cadastrado com sucesso!");
        // Primeiro acesso (nem troca de PIN, nem PIN já existente) passa
        // pelo pré-cadastro antes de cair no dashboard.
        const isFirstTimeSetup = !isChangeFlow && !hadExistingPin;
        setTimeout(() => {
          router.replace(isFirstTimeSetup ? "/onboarding" : "/dashboard");
        }, 1000);
      } else {
        if (enteredPin === storedPin) {
          await clearLockoutState();
          router.replace("/dashboard");
        } else {
          const attemptAt = nowMs();
          const next = registerFailure(lockout, attemptAt);
          setLockout(next);
          setNow(attemptAt);
          setPin("");
          await saveLockoutState(next);

          const lockMs = lockDurationMs(next.failures);
          if (lockMs > 0) {
            showAlert(
              "PIN incorreto",
              `Por segurança, o PIN ficou bloqueado por ${describeDuration(lockMs)}.`,
            );
          } else {
            const left = attemptsBeforeFirstLock(next);
            showAlert(
              "PIN incorreto",
              `Restam ${left} ${left === 1 ? "tentativa" : "tentativas"} antes de um bloqueio temporário.`,
            );
          }
        }
      }
    } catch (error) {
      logError("Erro ao processar PIN:", error);
      showAlert("Erro", "Não foi possível validar a segurança.");
      setPin("");
    }
  };
  return (
    <View style={styles.container}>
      {isSettingUp && hadExistingPin && (
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.replace("/dashboard")}
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
      )}
      <Ionicons
        name="lock-closed-outline"
        size={48}
        color={colors.income}
        style={{ marginBottom: 16 }}
      />
      <Text style={styles.title}>
        {isSettingUp ? "Crie seu PIN de Segurança" : "Digite seu PIN"}
      </Text>
      <Text style={styles.subtitle}>
        {isSettingUp
          ? "Escolha uma senha de 4 dígitos"
          : "Insira sua senha para desbloquear"}
      </Text>
      {isLocked && (
        <Text style={[styles.subtitle, styles.lockedText]}>
          Muitas tentativas incorretas. Tente novamente em{" "}
          {formatCountdown(lockRemainingMs)}.
        </Text>
      )}

      <View style={styles.pinDotsContainer}>
        {[0, 1, 2, 3].map((index) => (
          <View
            key={index}
            style={[
              styles.dot,
              index < pin.length
                ? { backgroundColor: colors.accent, borderColor: colors.accent }
                : { backgroundColor: "transparent" },
            ]}
          />
        ))}
      </View>

      <View style={[styles.keypad, isLocked && styles.keypadLocked]}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "bio", "0", "back"].map(
          (item, index) => {
            // Lógica do botão de Biometria
            if (item === "bio") {
              if (!isSettingUp && isBiometricSupported) {
                return (
                  <TouchableOpacity
                    key={index}
                    style={styles.keyEmpty}
                    onPress={handleBiometricAuth}
                  >
                    <Ionicons name="finger-print-outline" size={36} color={colors.income} />
                  </TouchableOpacity>
                );
              }
              return <View key={index} style={styles.keyEmpty} />;
            }

            // Lógica do botão de Apagar
            if (item === "back") {
              return (
                <TouchableOpacity
                  key={index}
                  style={styles.key}
                  onPress={handleDelete}
                >
                  <Ionicons
                    name="backspace-outline"
                    size={24}
                    color={colors.textPrimary}
                  />
                </TouchableOpacity>
              );
            }

            // Teclas numéricas padrão
            return (
              <TouchableOpacity
                key={index}
                style={styles.key}
                onPress={() => handlePressNumber(item)}
              >
                <Text style={styles.keyText}>{item}</Text>
              </TouchableOpacity>
            );
          },
        )}
      </View>

      <CustomAlert
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        onClose={() => setAlertVisible(false)}
      />
    </View>
  );
}

const useStyles = makeStyles(({ colors, highContrast }) => ({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  backButton: {
    position: "absolute",
    top: 60,
    left: 24,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    // No alto contraste escuro o círculo (quase preto) some no fundo preto: ganha um anel.
    borderWidth: highContrast ? 1 : 0,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    color: colors.textPrimary,
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 15,
    marginBottom: 32,
    textAlign: "center",
  },
  lockedText: {
    color: colors.expense,
    fontWeight: "700",
    marginTop: -16,
  },
  keypadLocked: {
    opacity: 0.35,
  },
  pinDotsContainer: {
    flexDirection: "row",
    gap: 18,
    marginBottom: 48,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.borderSubtle,
  },
  keypad: {
    width: "100%",
    maxWidth: 300,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 24,
    rowGap: 16,
  },
  key: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.surface,
    borderWidth: highContrast ? 1 : 0,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  keyEmpty: {
    width: 76,
    height: 76,
    justifyContent: "center",
    alignItems: "center",
  },
  keyText: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: "500",
  },
}));
