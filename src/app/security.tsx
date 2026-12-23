import { Ionicons } from "@expo/vector-icons";
import * as LocalAuthentication from "expo-local-authentication";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { AppState, TouchableOpacity, View } from "react-native";
import { AppButton } from "../components/common/AppButton";
import { CustomAlert } from "../components/common/CustomAlert";
import { PIN_LENGTH, PinDots, PinKeypad } from "../components/security/PinKeypad";
import { PinNotice } from "../components/security/PinNotice";
import { useReplaceRoute } from "../hooks/useReplaceRoute";
import { getAppLockStatus, setAppLockStatus, useAppLockStatus } from "../services/appLock";
import { resolvePinState, type PinState } from "../services/pinSetup";
import { logError } from "../utils/logger";
import { monotonicNow } from "../utils/monotonicClock";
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

/** O que a tela mostra: pedir o PIN, criar um, ou um dos avisos (ver `PinState`). */
type PinStep = PinState["status"];

/**
 * Trocar o PIN só vale para quem já desbloqueou: `mode=change` também chega por link (myapp://security?mode=change).
 * Decidido ao abrir a tela; se o app travar com a troca aberta, ela volta a pedir o PIN para entrar.
 * Mesmo desbloqueado, a troca confirma antes o PIN atual (ou a digital): o app pode estar aberto na mão de outra pessoa.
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
  const replaceRoute = useReplaceRoute();
  const [pin, setPin] = useState("");
  const [storedPin, setStoredPin] = useState<string | null>(null);
  const [step, setStep] = useState<PinStep>("ask");
  // O PIN se perdeu e o dono confirmou que é ele: cria outro e vai para os dados que já existem.
  const [isRecovering, setIsRecovering] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isBiometricSupported, setIsBiometricSupported] = useState(false);
  // Bloqueio progressivo depois de PINs errados seguidos (só vale para digitar o PIN, não para cadastrar).
  const [lockout, setLockout] = useState<LockoutState>(EMPTY_LOCKOUT);
  const [now, setNow] = useState(monotonicNow);
  const lockRemainingMs = step === "create" ? 0 : remainingLockMs(lockout, now);
  const isLocked = lockRemainingMs > 0;

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");

  const showAlert = (title: string, message: string) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVisible(true);
  };

  /** PIN certo ou digital: entra no app ou, na troca, passa para o PIN novo. */
  const handleConfirmed = async () => {
    await clearLockoutState();
    if (isChangeFlow) {
      setLockout(EMPTY_LOCKOUT);
      setPin("");
      setStep("create");
      return;
    }
    setAppLockStatus("unlocked");
    replaceRoute("/dashboard");
  };

  const handleBiometricAuth = async () => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: isChangeFlow ? "Confirme que é você" : "Desbloqueie o Meu Finanças",
        cancelLabel: "Cancelar",
        // Só a biometria: sem isto o Android aceita também a senha do celular, que outras pessoas podem saber.
        disableDeviceFallback: true,
      });
      // A biometria é do sistema, que tem os próprios limites de tentativas.
      if (result.success) await handleConfirmed();
    } catch (error) {
      logError("Erro na biometria:", error);
    }
  };

  /** Sem o PIN para conferir, a prova é o bloqueio do próprio celular: aqui a senha dele vale. */
  const handleRecover = async () => {
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) {
        showAlert(
          "Celular sem bloqueio de tela",
          "Crie uma senha ou cadastre a digital nas configurações do Android e volte aqui.",
        );
        return;
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Confirme que o celular é seu",
      });
      if (!result.success) return;
      setPin("");
      setIsRecovering(true);
      setStep("create");
    } catch (error) {
      logError("Erro ao confirmar o dono do celular:", error);
      showAlert("Erro", "Não foi possível confirmar. Tente de novo.");
    }
  };

  const applyPinState = (state: PinState) => {
    if (state.status === "ask") setStoredPin(state.storedPin);
    setStep(state.status);
  };

  // Saiu do app no meio da recuperação: a confirmação deixa de valer.
  useEffect(() => {
    if (!isRecovering) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "background") return;
      setIsRecovering(false);
      setPin("");
      // Se o PIN novo já foi gravado, passa a pedir ele.
      resolvePinState().then(applyPinState);
    });
    return () => subscription.remove();
  }, [isRecovering]);

  const handleRetryRead = async () => {
    setIsRetrying(true);
    const state = await resolvePinState();
    // O bloqueio por tentativas também pode ter falhado na abertura: relê antes de liberar o teclado.
    setLockout(await getLockoutState());
    setNow(monotonicNow());
    applyPinState(state);
    setPin("");
    setIsRetrying(false);
  };

  useEffect(() => {
    let cancelled = false;

    resolvePinState().then((state) => {
      if (!cancelled) applyPinState(state);
    });

    getLockoutState().then((state) => {
      if (cancelled) return;
      setLockout(state);
      setNow(monotonicNow());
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
  }, []);

  // Enquanto bloqueado, faz o contador regressivo andar e libera o teclado no fim.
  useEffect(() => {
    if (lockout.lockedUntil <= monotonicNow()) return;

    const timer = setInterval(() => {
      const current = monotonicNow();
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
      if (step === "create") {
        // O app pode ter travado depois da última tecla: sem desbloqueio, não troca o PIN.
        if (isChangeFlow && getAppLockStatus() !== "unlocked") return;
        await savePin(enteredPin);

        showAlert("Sucesso", "PIN de segurança cadastrado com sucesso!");
        // Primeiro acesso (nem troca de PIN, nem PIN já existente) passa
        // pelo pré-cadastro antes de cair no dashboard.
        const isFirstTimeSetup = !isChangeFlow && !isRecovering;
        setTimeout(() => {
          if (isFirstTimeSetup) setAppLockStatus("onboarding");
          else if (isRecovering) setAppLockStatus("unlocked");
          replaceRoute(isFirstTimeSetup ? "/onboarding" : "/dashboard");
        }, 1000);
      } else {
        if (enteredPin === storedPin) {
          await handleConfirmed();
        } else {
          const attemptAt = monotonicNow();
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

  const texts = PIN_TEXTS[step === "create" ? "create" : isChangeFlow ? "confirm" : "ask"];

  return (
    <View style={styles.container}>
      {isChangeFlow && (
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => replaceRoute("/dashboard")}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
      )}

      {step === "read-failed" ? (
        <PinNotice
          title="Não foi possível ler seu PIN"
          message="Seus dados continuam salvos. Tente de novo; se o erro continuar, feche o app e abra outra vez."
        >
          <AppButton variant="primary" label="Tentar de novo" onPress={handleRetryRead} loading={isRetrying} />
          {isBiometricSupported ? (
            <AppButton
              variant="outline"
              icon="finger-print-outline"
              label={isChangeFlow ? "Confirmar com a digital" : "Entrar com a digital"}
              onPress={handleBiometricAuth}
              disabled={isRetrying}
            />
          ) : null}
        </PinNotice>
      ) : step === "missing" ? (
        <PinNotice
          title="Seu PIN não está neste celular"
          message="Seus dados estão aqui, mas o PIN não. Isso acontece ao trazer o app de outro celular. Para criar um PIN novo, confirme com a digital ou a senha do celular."
        >
          <AppButton variant="primary" label="Confirmar e criar PIN" onPress={handleRecover} />
        </PinNotice>
      ) : (
        <>
          <Ionicons
            name="lock-closed-outline"
            size={48}
            color={colors.income}
            style={{ marginBottom: 16 }}
          />
          <Text style={styles.title}>{texts.title}</Text>
          <Text style={styles.subtitle}>{texts.subtitle}</Text>
          {isLocked && (
            <Text style={[styles.subtitle, styles.lockedText]}>
              Muitas tentativas incorretas. Tente novamente em{" "}
              {formatCountdown(lockRemainingMs)}. Com a tela apagada, a contagem pode parar.
            </Text>
          )}

          <PinDots filled={pin.length} />

          <PinKeypad
            onPressNumber={handlePressNumber}
            onDelete={handleDelete}
            onBiometric={step === "ask" && isBiometricSupported ? handleBiometricAuth : undefined}
            locked={isLocked}
          />
        </>
      )}

      <CustomAlert
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        onClose={() => setAlertVisible(false)}
      />
    </View>
  );
}

const PIN_TEXTS = {
  create: { title: "Crie seu PIN de Segurança", subtitle: "Escolha uma senha de 4 dígitos" },
  confirm: { title: "Digite seu PIN atual", subtitle: "Confirme que é você para criar um PIN novo" },
  ask: { title: "Digite seu PIN", subtitle: "Insira sua senha para desbloquear" },
};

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
}));
