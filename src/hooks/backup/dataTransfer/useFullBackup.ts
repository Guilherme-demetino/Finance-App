import { useAlert } from "../../../context/AlertContext";
import { readBackupData } from "../../../database/backupTables";
import { recordManualBackup } from "../../../services/backup/autoBackup";
import { realAutoBackupDeps } from "../../../services/backup/autoBackupDeps";
import { BackupProtectionError, protectBackupText } from "../../../services/backup/backupProtection";
import { realBackupProtectionDeps } from "../../../services/backup/backupProtectionDeps";
import { shareFile, writeCacheFile } from "../../../services/backup/shareFile";
import { backupFileName, buildBackupFile, serializeBackup } from "../../../utils/backup/backup";
import { logError } from "../../../utils/logger";

/** Gerar o backup completo (com senha, se a proteção estiver ligada) e mandar para o compartilhamento. */
export function useFullBackup() {
  const { showAlert } = useAlert();

  /** Backup completo do app (arquivo JSON): vai para o compartilhamento, onde dá para guardar no Drive. */
  const handleExportBackup = async () => {
    try {
      const now = new Date();
      // Com a proteção por senha ligada o arquivo sai cifrado; se não der para cifrar, não sai (nunca aberto).
      const text = await protectBackupText(
        realBackupProtectionDeps,
        serializeBackup(buildBackupFile(await readBackupData(), now)),
      );

      const file = writeCacheFile(backupFileName(now), text);
      const shared = await shareFile(file, {
        mimeType: "application/json",
        dialogTitle: "Salvar backup completo",
        UTI: "public.json",
      });
      if (shared) {
        // Só serve para o lembrete de backup; se falhar, o backup em si já foi entregue.
        await recordManualBackup(realAutoBackupDeps).catch(() => {});
      } else {
        showAlert(
          "Erro",
          "O compartilhamento não está disponível neste dispositivo.",
        );
      }
    } catch (error) {
      logError("Erro ao gerar o backup completo:", error);
      showAlert(
        "Erro",
        error instanceof BackupProtectionError ? error.message : "Não foi possível gerar o backup.",
      );
    }
  };

  return { handleExportBackup };
}
