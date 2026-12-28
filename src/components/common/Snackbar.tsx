import { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, TouchableOpacity } from "react-native";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { useStableCallback } from "../../hooks/useStableCallback";
import { Text, makeStyles } from "../../theme";

// Com "Desfazer" fica mais tempo: a pessoa precisa ler, decidir e alcançar o botão.
const DISMISS_MS = 2500;
const DISMISS_WITH_UNDO_MS = 6000;
const MOTION_MS = 180;
// Quanto arrastar para o lado para fechar.
const SWIPE_DISTANCE = 60;

interface SnackbarProps {
  message: string;
  /** Sem ela, é só um aviso. */
  onUndo?: () => void;
  onDismiss: () => void;
}

/** Aviso rápido que sobe, some sozinho e fecha ao ser arrastado para o lado; nas exclusões, com a chance de desfazer. Quem posiciona é o SnackbarContainer. */
export function Snackbar({ message, onUndo, onDismiss }: SnackbarProps) {
  const styles = useStyles();
  const stableDismiss = useStableCallback(onDismiss);
  const reduceMotion = useReduceMotion();
  const [shown] = useState(() => new Animated.Value(0));
  const [dragX] = useState(() => new Animated.Value(0));
  const swipeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Apaga o aviso, escorregando para o lado em que foi arrastado (0 = no lugar). */
  const leave = useStableCallback((toX: number) => {
    const duration = reduceMotion ? 0 : MOTION_MS;
    Animated.timing(shown, { toValue: 0, duration, useNativeDriver: true }).start();
    if (toX !== 0) Animated.timing(dragX, { toValue: toX, duration, useNativeDriver: true }).start();
  });
  const release = useStableCallback((dx: number) => {
    if (Math.abs(dx) < SWIPE_DISTANCE) {
      Animated.spring(dragX, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
      return;
    }
    leave(dx > 0 ? 400 : -400);
    swipeTimer.current = setTimeout(stableDismiss, MOTION_MS);
  });
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy),
      onPanResponderMove: (_, { dx }) => dragX.setValue(dx),
      onPanResponderRelease: (_, { dx }) => release(dx),
      onPanResponderTerminate: () => release(0),
    }),
  );

  useEffect(() => {
    Animated.timing(shown, { toValue: 1, duration: MOTION_MS, useNativeDriver: true }).start();
    return () => {
      if (swipeTimer.current) clearTimeout(swipeTimer.current);
    };
  }, [shown]);

  useEffect(() => {
    const duration = onUndo ? DISMISS_WITH_UNDO_MS : DISMISS_MS;
    const timers = [setTimeout(() => leave(0), duration - MOTION_MS), setTimeout(stableDismiss, duration)];
    return () => timers.forEach(clearTimeout);
    // Reinicia a contagem só quando a mensagem muda (não a cada re-render).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message]);

  return (
    <Animated.View
      {...pan.panHandlers}
      style={[
        styles.bar,
        {
          opacity: shown,
          transform: [
            { translateX: dragX },
            { translateY: reduceMotion ? 0 : shown.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
          ],
        },
      ]}
      accessibilityLiveRegion="polite"
    >
      <Text style={styles.message} numberOfLines={2}>
        {message}
      </Text>
      {onUndo ? (
        <TouchableOpacity onPress={onUndo} style={styles.undoButton} accessibilityRole="button">
          <Text style={styles.undoText}>Desfazer</Text>
        </TouchableOpacity>
      ) : null}
    </Animated.View>
  );
}

const useStyles = makeStyles((theme) => {
  const { colors } = theme;
  return {
    bar: {
      flexDirection: "row",
      alignItems: "center",
      width: "100%",
      // A altura do "+", que fica ao lado.
      minHeight: 56,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingVertical: 7,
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
      minHeight: 40,
      justifyContent: "center",
      paddingHorizontal: 8,
    },
    undoText: {
      color: colors.accent,
      fontSize: 14,
      fontWeight: "700",
    },
  };
});
