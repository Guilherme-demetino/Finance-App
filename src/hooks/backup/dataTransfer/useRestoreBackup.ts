import { File } from "expo-file-system";
import { useState } from "react";

import { useAlert } from "../../../context/AlertContext";
import { useReloadDashboard } from "../../../context/DashboardProviders";
import { readBackupData, replaceAllData } from "../../../database/backupTables";
import { adoptProtection, unlockBackup, type ProtectionKey } from "../../../services/backup/backupProtection";
import { realBackupProtectionDeps } from "../../../services/backup/backupProtectionDeps";
import { resetBudgetAlertState } from "../../../services/notifications/budgetAlerts";
import { realBudgetAlertDeps } from "../../../services/notifications/budgetAlertsDeps";
import { countBackup, parseBackup, type BackupCounts, type BackupFile } from "../../../utils/backup/backup";
import { logError } from "../../../utils/logger";
import { yieldToUi } from "../../../utils/yieldToUi";

export interface PendingRestore {
  backup: BackupFile;
  current: BackupCounts;
  /** A chave do arquivo aberto pela senha, para continuar protegendo depois de restaurar (se o usuário quis). */
  adopt: ProtectionKey | null;
}

/**
 * Restaurar um backup completo: escolher o arquivo, pedir a senha se for protegido, mostrar o que
 * vai ser trocado e só então substituir os dados.
 */
export function useRestoreBackup() {
  const { showAlert } = useAlert();
  const reloadDashboard = useReloadDashboard();
  const [pendingRestore, setPendingRestore] = useState<PendingRestore | null>(null);
  // Arquivo protegido que ainda espera a senha, e o estado da abertura.
  const [pendingPassword, setPendingPassword] = useState<{ text: string } | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [isReading, setIsReadingImport] = useState(false);

  /** Valida o conteúdo já aberto e prepara a confirmação. */
  const prepareRestore = async (text: string, adopt: ProtectionKey | null) => {
    const result = parseBackup(text);
    if (!result.ok) {
      showAlert("Backup inválido", result.error);
      return;
    }

    setPendingRestore({
      backup: result.backup,
      current: countBackup(await readBackupData()),
      adopt,
    });
  };

  /**
   * Lê e valida o arquivo; nada é alterado até o usuário confirmar. Um backup protegido
   * abre sozinho se a chave deste aparelho é a dele; senão pede a senha.
   */
  const handleRestoreBackup = async () => {
    try {
      const picked = await File.pickFileAsync({ mimeTypes: "*/*" });
      if (picked.canceled) return;

      setIsReadingImport(true);
      const text = await picked.result.text();
      const unlocked = await unlockBackup(realBackupProtectionDeps, text);

      if (unlocked.status === "invalid") {
        showAlert("Backup inválido", unlocked.error);
      } else if (unlocked.status === "needs-password") {
        setPasswordError(null);
        setPendingPassword({ text });
      } else if (unlocked.status === "wrong-password") {
        showAlert("Backup inválido", "Senha incorreta ou arquivo alterado.");
      } else {
        await prepareRestore(unlocked.text, unlocked.status === "opened" ? unlocked.adoptable : null);
      }
    } catch (error) {
      logError("Erro ao ler o backup:", error);
      showAlert("Erro", "Não foi possível ler o arquivo selecionado.");
    } finally {
      setIsReadingImport(false);
    }
  };

  /** A senha digitada para abrir o backup protegido (pode levar alguns segundos: é o custo da chave). */
  const submitRestorePassword = async (password: string, keepProtection: boolean) => {
    const pending = pendingPassword;
    if (!pending) return;

    setIsUnlocking(true);
    setPasswordError(null);
    try {
      await yieldToUi();
      const unlocked = await unlockBackup(realBackupProtectionDeps, pending.text, password);
      if (unlocked.status === "wrong-password") {
        setPasswordError("Senha incorreta ou arquivo alterado.");
      } else if (unlocked.status === "opened") {
        setPendingPassword(null);
        await prepareRestore(unlocked.text, keepProtection ? unlocked.adoptable : null);
      } else {
        setPendingPassword(null);
        showAlert("Backup inválido", "Não foi possível abrir esse arquivo.");
      }
    } catch (error) {
      logError("Erro ao abrir o backup protegido:", error);
      setPasswordError("Não foi possível abrir o backup. Tente de novo.");
    } finally {
      setIsUnlocking(false);
    }
  };

  const cancelRestorePassword = () => {
    setPendingPassword(null);
    setPasswordError(null);
  };

  const confirmRestore = async () => {
    const restore = pendingRestore;
    setPendingRestore(null);
    if (!restore) return;

    try {
      await replaceAllData(restore.backup.data);
      // Dados novos: os alertas de orçamento recomeçam do ponto de partida, sem avisar o que já vinha assim.
      await resetBudgetAlertState(realBudgetAlertDeps).catch((error) =>
        logError("Erro ao reiniciar os alertas de orçamento:", error),
      );

      // Continua protegendo com a mesma senha (se o usuário quis). Não falha a restauração, que já foi feita.
      let keptProtection = false;
      if (restore.adopt) {
        try {
          await adoptProtection(realBackupProtectionDeps, restore.adopt);
          keptProtection = true;
        } catch (error) {
          logError("Erro ao manter a proteção do backup:", error);
        }
      }

      reloadDashboard();
      showAlert(
        "Sucesso",
        keptProtection
          ? "Backup restaurado. Os dados do app foram substituídos e seus próximos backups continuam protegidos com a mesma senha."
          : "Backup restaurado. Os dados do app foram substituídos.",
      );
    } catch (error) {
      logError("Erro ao restaurar o backup:", error);
      showAlert(
        "Erro",
        "Não foi possível restaurar o backup. Nada foi alterado nos dados do app.",
      );
    }
  };

  return {
    handleRestoreBackup,
    pendingRestore,
    setPendingRestore,
    confirmRestore,
    pendingPassword,
    passwordError,
    isUnlocking,
    submitRestorePassword,
    cancelRestorePassword,
    isReading,
  };
}
