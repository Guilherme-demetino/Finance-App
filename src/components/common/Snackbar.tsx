import { useEffect } from "react";
import { TouchableOpacity, View } from "react-native";
import { useStableCallback } from "../../hooks/useStableCallback";
import { Text, makeStyles } from "../../theme";

// Com "Desfazer" fica mais tempo: a pessoa precisa ler, decidir e alcançar o botão.
const DISMISS_MS = 4000;
const DISMISS_WITH_UNDO_MS = 6000;

interface SnackbarProps {
  message: string;
  /** Sem ela, é só um aviso. */
  onUndo?: () => void;
  onDismiss: () => void;
}

/** Aviso rápido que some sozinho; nas exclusões, com a chance de desfazer. Quem posiciona é o SnackbarContainer. */
export function Snackbar({ message, onUndo, onDismiss }: SnackbarProps) {
  const styles = useStyles();
  const stableDismiss = useStableCallback(onDismiss);

  useEffect(() => {
    const timer = setTimeout(stableDismiss, onUndo ? DISMISS_WITH_UNDO_MS : DISMISS_MS);
    return () => clearTimeout(timer);
    // Reinicia a contagem só quando a mensagem muda (não a cada re-render).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message]);

  return (
    <View style={styles.bar} accessibilityLiveRegion="polite">
      <Text style={styles.message} numberOfLines={2}>
        {message}
      </Text>
      {onUndo ? (
        <TouchableOpacity onPress={onUndo} style={styles.undoButton} accessibilityRole="button">
          <Text style={styles.undoText}>Desfazer</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((theme) => {
  const { colors } = theme;
  return {
    bar: {
      flexDirection: "row",
      alignItems: "center",
      width: "100%",
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 16,
      elevation: 6,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
    },
    message: {
      flex: 1,
      color: colors.textPrimary,
      fontSize: 13,
      marginRight: 12,
    },
    undoButton: {
      paddingVertical: 4,
      paddingHorizontal: 8,
    },
    undoText: {
      color: colors.accent,
      fontSize: 14,
      fontWeight: "700",
    },
  };
});
