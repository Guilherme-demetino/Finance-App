import { Modal, TouchableOpacity, View } from "react-native";
import { Text, TextInput, makeStyles, modalCard, modalScrim, useTheme } from "../../theme";

/** Pop-up para trocar o nome mostrado no cabeçalho ("Olá, nome"), aberto pelo menu do perfil. */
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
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
    // Fica no topo pra o teclado (que abre na hora, por causa do autoFocus)
    // não cobrir o campo nem os botões.
    topOverlay: {
      flex: 1,
      backgroundColor: modalScrim(theme, 0.6),
      justifyContent: "flex-start",
      alignItems: "center",
      paddingTop: 100,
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
