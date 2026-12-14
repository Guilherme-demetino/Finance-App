import { ActivityIndicator, Modal, View } from "react-native";

import { AppButton } from "../common/AppButton";

import { SettingsRow, SettingsSection } from "../settings/Settings";
import type { AutoBackupSettings } from "../../services/backup/autoBackup";
import type { ProtectionStatus } from "../../services/backup/backupProtection";
import { describeLastBackup, KEEP_BACKUPS } from "../../utils/backup/autoBackup";
import { Text, makeStyles, modalCard, modalScrim, useTheme } from "../../theme";

interface AutoBackupModalProps {
  visible: boolean;
  settings: AutoBackupSettings | null;
  isBusy: boolean;
  /** Se os backups saem protegidos por senha (só informativo; a configuração fica em Proteger Backups com Senha). */
  protection?: ProtectionStatus | null;
  onClose: () => void;
  onChooseFolder: () => void;
  onBackupNow: () => void;
  onDisable: () => void;
}

/** Liga, desliga e confere o backup automático numa pasta (por exemplo, do Google Drive). */
export function AutoBackupModal({
  visible,
  settings,
  isBusy,
  protection = null,
  onClose,
  onChooseFolder,
  onBackupNow,
  onDisable,
}: AutoBackupModalProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const hasFolder = settings?.folderUri != null;
  const lastBackup = describeLastBackup(settings?.lastAt ?? null);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>Backup automático</Text>
          <Text style={styles.description}>
            O app salva um backup completo na pasta que você escolher (pode ser uma pasta do Google Drive),
            no máximo uma vez por dia, quando você abre o app. Ficam os {KEEP_BACKUPS} mais recentes.
          </Text>

          <SettingsSection
            variant="inset"
            style={styles.status}
            footer={settings?.lastError ? <Text style={styles.errorText}>{settings.lastError}</Text> : undefined}
          >
            <SettingsRow
              title="Situação"
              right={
                <Text style={[styles.statusValue, { color: hasFolder ? colors.income : colors.textMuted }]}>
                  {hasFolder ? "Ligado" : "Desligado"}
                </Text>
              }
            />
            {hasFolder && <SettingsRow title="Pasta" value={settings?.folderName ?? "Pasta escolhida"} />}
            {hasFolder && <SettingsRow title="Último backup" value={lastBackup} />}
            {hasFolder && (
              <SettingsRow
                title="Senha dos backups"
                value={protection === "on" ? "Ligada" : protection === "broken" ? "Com problema" : "Desligada"}
              />
            )}
          </SettingsSection>

          {isBusy && <ActivityIndicator color={colors.income} style={{ marginBottom: 12 }} />}

          <AppButton
            variant="primary"
            label={hasFolder ? "Trocar pasta" : "Escolher pasta"}
            onPress={onChooseFolder}
            disabled={isBusy}
            style={styles.action}
          />

          {hasFolder && (
            <>
              <AppButton variant="outline" label="Fazer backup agora" onPress={onBackupNow} disabled={isBusy} style={styles.action} />
              <AppButton variant="danger" label="Desligar" onPress={onDisable} disabled={isBusy} style={styles.action} />
            </>
          )}

          <AppButton variant="ghost" label="Fechar" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((theme) => {
  const { colors } = theme;
  return {
    overlay: {
      flex: 1,
      backgroundColor: modalScrim(theme, 0.6),
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    card: {
      width: "100%",
      ...modalCard(theme),
      borderRadius: 20,
      padding: 20,
    },
    title: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: "700",
      marginBottom: 8,
    },
    description: {
      color: colors.textMuted,
      fontSize: 14,
      lineHeight: 20,
      marginBottom: 16,
    },
    status: { marginBottom: 16 },
    action: { marginBottom: 10 },
    statusValue: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: "600",
    },
    errorText: {
      color: colors.expense,
      fontSize: 13,
      marginTop: 8,
      marginHorizontal: 4,
    },
  };
});
