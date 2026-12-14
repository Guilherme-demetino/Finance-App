import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { Image, Modal, ScrollView, TouchableOpacity, View } from "react-native";
import { Text, TextInput, makeStyles, modalCard, modalScrim, useTheme } from "../../theme";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

/** Estado mostrado à direita de algumas opções (ex.: "Ligado", "1.3.0"). Ausente = nada à direita. */
export interface ProfileMenuHints {
  autoBackup?: string;
  backupProtection?: string;
  appVersion?: string;
}

interface ProfileMenuModalProps {
  visible: boolean;
  onClose: () => void;
  userName: string;
  userImage: string | null;
  onPickImage: () => void;
  onOpenEditName: () => void;
  onExportPDF: () => void;
  onExportCSV: () => void;
  onImportFile: () => void;
  onExportBackup: () => void;
  onRestoreBackup: () => void;
  onOpenAutoBackup: () => void;
  onOpenBackupProtection: () => void;
  onOpenUpdates: () => void;
  onOpenAppearance: () => void;
  onOpenReminders: () => void;
  onChangePIN: () => void;
  onOpenTrash: () => void;
  onOpenAccounts: () => void;
  onWipeData: () => void;
  hints?: ProfileMenuHints;
}

interface MenuItem {
  label: string;
  icon: IoniconName;
  onPress: () => void;
  hint?: string;
}

/**
 * Menu do perfil como lista limpa (estilo YouTube): opções agrupadas em seções, ícone de
 * contorno + texto sem divisórias, e o estado de algumas à direita.
 */
export function ProfileMenuModal({
  visible,
  onClose,
  userName,
  userImage,
  onPickImage,
  onOpenEditName,
  onExportPDF,
  onExportCSV,
  onImportFile,
  onExportBackup,
  onRestoreBackup,
  onOpenAutoBackup,
  onOpenBackupProtection,
  onOpenUpdates,
  onOpenAppearance,
  onOpenReminders,
  onChangePIN,
  onOpenTrash,
  onOpenAccounts,
  onWipeData,
  hints = {},
}: ProfileMenuModalProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  if (!visible) return null;

  const sections: { title: string; items: MenuItem[] }[] = [
    {
      title: "Dados",
      items: [
        { label: "Exportar relatório PDF", icon: "document-text-outline", onPress: onExportPDF },
        { label: "Exportar transações (CSV)", icon: "download-outline", onPress: onExportCSV },
        { label: "Importar extrato ou backup", icon: "cloud-upload-outline", onPress: onImportFile },
        { label: "Lixeira", icon: "trash-bin-outline", onPress: onOpenTrash },
      ],
    },
    {
      title: "Backup",
      items: [
        { label: "Backup completo (arquivo)", icon: "save-outline", onPress: onExportBackup },
        { label: "Restaurar backup", icon: "refresh-circle-outline", onPress: onRestoreBackup },
        { label: "Backup automático", icon: "cloud-done-outline", onPress: onOpenAutoBackup, hint: hints.autoBackup },
        {
          label: "Senha dos backups",
          icon: "shield-checkmark-outline",
          onPress: onOpenBackupProtection,
          hint: hints.backupProtection,
        },
      ],
    },
    {
      title: "App",
      items: [
        { label: "Aparência e acessibilidade", icon: "color-palette-outline", onPress: onOpenAppearance },
        { label: "Lembretes e alertas", icon: "notifications-outline", onPress: onOpenReminders },
        { label: "Atualizações do app", icon: "sync-outline", onPress: onOpenUpdates, hint: hints.appVersion },
      ],
    },
    {
      title: "Segurança",
      items: [{ label: "Alterar PIN de segurança", icon: "lock-closed-outline", onPress: onChangePIN }],
    },
    {
      title: "Contas",
      items: [{ label: "Contas", icon: "wallet-outline", onPress: onOpenAccounts }],
    },
  ];

  return (
    // onRequestClose: sem ele o botão "voltar" do Android não fecha o menu.
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} style={styles.menuContainer}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onPickImage} accessibilityRole="button" accessibilityLabel="Trocar foto de perfil">
              {userImage ? (
                <Image source={{ uri: userImage }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Ionicons name="person-outline" size={24} color={colors.textPrimary} />
                </View>
              )}
            </TouchableOpacity>
            <View style={styles.userInfo}>
              <Text style={styles.userName} numberOfLines={1}>
                {userName}
              </Text>
              <TouchableOpacity onPress={onOpenEditName} accessibilityRole="button" hitSlop={8}>
                <Text style={styles.editNameText}>Editar nome</Text>
              </TouchableOpacity>
            </View>
            {/* No canto oposto ao da foto, alinhado ao topo. */}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Fechar menu"
            >
              <Ionicons name="close" size={22} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {sections.map((section) => (
              <View key={section.title} style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">
                  {section.title}
                </Text>
                {section.items.map((entry) => (
                  <TouchableOpacity
                    key={entry.label}
                    style={styles.menuItem}
                    onPress={entry.onPress}
                    accessibilityRole="button"
                    accessibilityLabel={entry.hint ? `${entry.label}: ${entry.hint}` : entry.label}
                  >
                    <Ionicons name={entry.icon} size={22} color={colors.textPrimary} />
                    <Text style={styles.menuItemText}>{entry.label}</Text>
                    {entry.hint ? <Text style={styles.menuItemHint}>{entry.hint}</Text> : null}
                  </TouchableOpacity>
                ))}
              </View>
            ))}

            <View style={styles.divider} />

            <TouchableOpacity style={styles.menuItem} onPress={onWipeData} accessibilityRole="button">
              <Ionicons name="trash-outline" size={22} color={colors.expense} />
              <Text style={[styles.menuItemText, { color: colors.expense }]}>Zerar dados do app</Text>
            </TouchableOpacity>
          </ScrollView>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

interface EditNameModalProps {
  visible: boolean;
  onClose: () => void;
  newName: string;
  setNewName: (name: string) => void;
  onSave: () => void;
}

export function EditNameModal({
  visible,
  onClose,
  newName,
  setNewName,
  onSave,
}: EditNameModalProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.topOverlay}>
        <View style={styles.modalContainer}>
          <Text style={styles.modalTitle}>Como devemos te chamar?</Text>
          <TextInput
            style={styles.input}
            placeholder="Digite seu nome"
            placeholderTextColor={colors.textMuted}
            value={newName}
            onChangeText={setNewName}
            autoCorrect={false}
            autoFocus
          />
          <View style={styles.buttonRow}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveButton} onPress={onSave}>
              <Text style={styles.saveButtonText}>Salvar</Text>
            </TouchableOpacity>
          </View>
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
    },
    // Fica no topo pra o teclado (que abre na hora, por causa do autoFocus)
    // não cobrir o campo nem os botões.
    topOverlay: {
      flex: 1,
      backgroundColor: modalScrim(theme, 0.6),
      justifyContent: "flex-start",
      alignItems: "center",
      paddingTop: 100,
    },
    menuContainer: {
      width: "85%",
      maxHeight: "90%",
      ...modalCard(theme),
      borderRadius: 20,
      padding: 20,
    },
    closeButton: {
      alignSelf: "flex-start",
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      marginBottom: 8,
    },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: 28,
    },
    avatarPlaceholder: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.surfaceAlt,
      justifyContent: "center",
      alignItems: "center",
    },
    userInfo: {
      flex: 1,
      minWidth: 0,
    },
    userName: {
      color: colors.textPrimary,
      fontSize: 18,
      fontWeight: "bold",
    },
    editNameText: {
      color: colors.accent,
      fontSize: 14,
      fontWeight: "600",
      marginTop: 4,
    },
    section: {
      marginTop: 16,
    },
    sectionTitle: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: "700",
      marginBottom: 2,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 16,
    },
    menuItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
      minHeight: 48,
    },
    menuItemText: {
      flex: 1,
      color: colors.textPrimary,
      fontSize: 16,
    },
    menuItemHint: {
      color: colors.textMuted,
      fontSize: 13,
    },
    modalContainer: {
      width: "85%",
      ...modalCard(theme),
      borderRadius: 20,
      padding: 24,
    },
    modalTitle: {
      color: colors.textPrimary,
      fontSize: 18,
      fontWeight: "bold",
      marginBottom: 16,
    },
    input: {
      backgroundColor: colors.surfaceAlt,
      color: colors.textPrimary,
      borderRadius: 8,
      padding: 12,
      fontSize: 16,
      marginBottom: 24,
    },
    buttonRow: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 16,
    },
    cancelButton: {
      paddingVertical: 10,
      paddingHorizontal: 16,
    },
    cancelButtonText: {
      color: colors.textSecondary,
      fontSize: 16,
    },
    saveButton: {
      backgroundColor: colors.income,
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: 8,
    },
    saveButtonText: {
      color: colors.textOnColor,
      fontSize: 16,
      fontWeight: "bold",
    },
  };
});
