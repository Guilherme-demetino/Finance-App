import { useAppReset } from "./dataTransfer/useAppReset";
import { useExportFiles } from "./dataTransfer/useExportFiles";
import { useFullBackup } from "./dataTransfer/useFullBackup";
import { useRestoreBackup } from "./dataTransfer/useRestoreBackup";
import { useStatementImport } from "./dataTransfer/useStatementImport";

/**
 * Exportar (PDF/CSV), backup completo, restaurar, importar extrato, trocar o PIN e zerar o app:
 * tudo que o menu do perfil dispara. Cada ação vive no próprio hook em hooks/backup/dataTransfer;
 * este só junta tudo para o menu (fechar o próprio menu é com quem chama).
 */
export function useDataTransfer() {
  const exportFiles = useExportFiles();
  const fullBackup = useFullBackup();
  const restore = useRestoreBackup();
  const statementImport = useStatementImport();
  const appReset = useAppReset();

  return {
    ...exportFiles,
    ...fullBackup,
    handleRestoreBackup: restore.handleRestoreBackup,
    pendingRestore: restore.pendingRestore,
    setPendingRestore: restore.setPendingRestore,
    confirmRestore: restore.confirmRestore,
    pendingPassword: restore.pendingPassword,
    passwordError: restore.passwordError,
    isUnlocking: restore.isUnlocking,
    submitRestorePassword: restore.submitRestorePassword,
    cancelRestorePassword: restore.cancelRestorePassword,
    handleImportFile: statementImport.handleImportFile,
    pendingImport: statementImport.pendingImport,
    setPendingImport: statementImport.setPendingImport,
    confirmImport: statementImport.confirmImport,
    // O menu mostra um só "lendo o arquivo...": vale para o backup e para o extrato.
    isReadingImport: restore.isReading || statementImport.isReading,
    ...appReset,
  };
}
