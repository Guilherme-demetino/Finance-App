import { useState, type ComponentProps } from "react";
import { Animated, TouchableOpacity, type GestureResponderEvent } from "react-native";

import { useReduceMotion } from "../../hooks/useReduceMotion";

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

/** Escala ao pressionar: leve o bastante para não distrair, perceptível o bastante para confirmar o toque. */
export const PRESSED_SCALE = 0.97;

type ScalePressableProps = ComponentProps<typeof TouchableOpacity>;

/**
 * TouchableOpacity que encolhe um pouco enquanto é pressionado, como os cartões e botões dos apps
 * grandes. Com "Remover animações" ligado no Android, fica só o escurecer do toque.
 * Usa o Animated do React Native (driver nativo), não o Reanimated.
 */
export function ScalePressable({ style, onPressIn, onPressOut, activeOpacity = 0.85, ...props }: ScalePressableProps) {
  const [scale] = useState(() => new Animated.Value(1));
  const reduceMotion = useReduceMotion();

  const animateTo = (toValue: number) => {
    if (reduceMotion) return;
    Animated.spring(scale, { toValue, useNativeDriver: true, speed: 40, bounciness: 0 }).start();
  };

  return (
    <AnimatedTouchable
      {...props}
      activeOpacity={activeOpacity}
      style={[style, { transform: [{ scale }] }]}
      onPressIn={(event: GestureResponderEvent) => {
        animateTo(PRESSED_SCALE);
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        animateTo(1);
        onPressOut?.(event);
      }}
    />
  );
}
