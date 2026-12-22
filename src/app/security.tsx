import { Ionicons } from "@expo/vector-icons";
import * as LocalAuthentication from "expo-local-authentication";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { AppButton } from "../components/common/AppButton";
import { CustomAlert } from "../components/common/CustomAlert";
import { PIN_LENGTH, PinDots, PinKeypad } from "../components/security/PinKeypad";
import { getAppLockStatus, setAppLockStatus, useAppLockStatus } from "../services/appLock";
import { resolvePinState, type PinState } from "../services/pinSetup";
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
import { clearLockoutState, getLockoutState, savePin, saveLockoutState } from "../utils/security";
import { Text, makeStyles, useTheme } from "../theme";

// Fora do componente: o lint do React Compiler não aceita chamar Date.now() direto dentro dos handlers.
const nowMs = () => Date.now();

/**
 * Trocar o PIN só vale para quem já desbloqueou: `mode=change` também chega por link (myapp://security?mode=change).
 * Decidido ao abrir a tela; se o app travar com a troca aberta, ela volta a pedir o PIN atual.
 */
export default function SecurityScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const lockStatus = useAppLockStatus();
  const [isChangeFlow, setIsChangeFlow] = useState(() => mode === "change" && lockStatus === "unlocked");
  if (isChangeFlow && lockStatus !== "unlocked") setIsChangeFlow(false);

  return <PinScreen key={isChangeFlow ? "change" : "unlock"} isChangeFlow={isChangeFlow} />;
}

function PinScreen({ isChangeFlow }: { isChangeFlow: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [storedPin, setStoredPin] = useState<string | null>(null);
  const [isSettingUp, setIsSettingUp] = useState(false);
  // Só é possível estar em isSettingUp com um PIN já existente através do
  // fluxo de troca (o cadastro inicial nunca chega em isSettingUp tendo
  // um PIN salvo). Usar isso pro botão de voltar em vez do parâmetro de
  // rota evita depender de o "mode=change" sobreviver à navegação.
  const [hadExistingPin, setHadExistingPin] = useState(false);
  // A leitura do PIN falhou: no lugar do teclado, o erro com "Tentar de novo".
  const [readFailed, setReadFailed] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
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
        setAppLockStatus("unlocked");
        router.replace("/dashboard");
      }
    } catch (error) {
      logError("Erro na biometria:", error);
    }
  };

  const applyPinState = (state: PinState) => {
    if (state.hadExistingPin !== undefined) setHadExistingPin(state.hadExistingPin);
    if (state.storedPin !== undefined) setStoredPin(state.storedPin);
    setIsSettingUp(state.isSettingUp);
    setReadFailed(state.readFailed ?? false);
  };

  const handleRetryRead = async () => {
    setIsRetrying(true);
    const state = await resolvePinState(isChangeFlow);
    // O bloqueio por tentativas também pode ter falhado na abertura: relê antes de liberar o teclado.
    setLockout(await getLockoutState());
    setNow(nowMs());
    applyPinState(state);
    setPin("");
    setIsRetrying(false);
  };

  useEffect(() => {
    let cancelled = false;

    resolvePinState(isChangeFlow).then((state) => {
      if (!cancelled) applyPinState(state);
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
    // isChangeFlow remonta a tela (key) e não muda durante a vida da tela: roda só na montagem.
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
    if (pin.length < PIN_LENGTH) {
      const newPin = pin + num;
      setPin(newPin);

      if (newPin.length === PIN_LENGTH) {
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
        // O app pode ter travado depois da última tecla: sem desbloqueio, não troca o PIN.
        if (isChangeFlow && getAppLockStatus() !== "unlocked") return;
        await savePin(enteredPin);

        showAlert("Sucesso", "PIN de segurança cadastrado com sucesso!");
        // Primeiro acesso (nem troca de PIN, nem PIN já existente) passa
        // pelo pré-cadastro antes de cair no dashboard.
        const isFirstTimeSetup = !isChangeFlow && !hadExistingPin;
        setTimeout(() => {
          if (isFirstTimeSetup) setAppLockStatus("onboarding");
          router.replace(isFirstTimeSetup ? "/onboarding" : "/dashboard");
        }, 1000);
      } else {
        if (enteredPin === storedPin) {
          await clearLockoutState();
          setAppLockStatus("unlocked");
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

  if (readFailed) {
    return (
      <View style={styles.container}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.expense} style={{ marginBottom: 16 }} />
        <Text style={styles.title}>Não foi possível ler seu PIN</Text>
        <Text style={styles.subtitle}>
          Seus dados continuam salvos. Tente de novo; se o erro continuar, feche o app e abra outra vez.
        </Text>
        <View style={styles.readFailedActions}>
          <AppButton variant="primary" label="Tentar de novo" onPress={handleRetryRead} loading={isRetrying} />
          {isBiometricSupported ? (
            <AppButton
              variant="outline"
              icon="finger-print-outline"
              label="Entrar com a digital"
              onPress={handleBiometricAuth}
              disabled={isRetrying}
            />
          ) : null}
        </View>
      </View>
    );
  }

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

      <PinDots filled={pin.length} />

      <PinKeypad
        onPressNumber={handlePressNumber}
        onDelete={handleDelete}
        onBiometric={!isSettingUp && isBiometricSupported ? handleBiometricAuth : undefined}
        locked={isLocked}
      />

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
  readFailedActions: {
    width: "100%",
    maxWidth: 300,
    gap: 12,
  },
  lockedText: {
    color: colors.expense,
    fontWeight: "700",
    marginTop: -16,
  },
}));
