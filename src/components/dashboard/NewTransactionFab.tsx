import { Ionicons } from "@expo/vector-icons";
import { usePathname } from "expo-router";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { ScalePressable } from "../common/ScalePressable";
import { useScrollY } from "../../context/DashboardUiContext";
import { useTransactionActions } from "../../context/TransactionFormContext";
import { useFabLayout } from "../../hooks/useFabLayout";
import { useDashboardStyles } from "../../styles/dashboardStyles";
import { useTheme } from "../../theme";
import { FAB_SHOWN, nextFabScroll } from "../../utils/fabScroll";

/** Botão "+" flutuante; no Início dá lugar às ações rápidas. Só usa as ações (estáveis), então nunca re-renderiza por dados. */
export function NewTransactionFab() {
  const { isVisible, bottom } = useFabLayout();
  return isVisible ? <Fab bottom={bottom} /> : null;
}

function Fab({ bottom }: { bottom: number }) {
  const { colors } = useTheme();
  const styles = useDashboardStyles();
  const { openNewTransactionModal } = useTransactionActions();
  const pathname = usePathname();
  const scrollY = useScrollY();
  const scroll = useSharedValue(FAB_SHOWN);

  // Sai da frente do conteúdo ao descer e volta ao subir.
  useAnimatedReaction(
    () => scrollY.get(),
    (y, previousY) => scroll.set(nextFabScroll(scroll.get(), y, previousY)),
  );
  // Cada aba começa com ele à vista.
  useEffect(() => {
    scroll.set(FAB_SHOWN);
  }, [pathname, scroll]);

  // Encolhido até zero ele também deixa de receber toques.
  const animated = useAnimatedStyle(() => {
    const size = withTiming(scroll.get().hidden ? 0 : 1, { duration: 180 });
    return { opacity: size, transform: [{ scale: size }] };
  });

  return (
    <Animated.View style={[styles.fab, { bottom }, animated]}>
      <ScalePressable
        style={fabStyles.button}
        onPress={openNewTransactionModal}
        accessibilityRole="button"
        accessibilityLabel="Nova transação"
      >
        <Ionicons name="add" size={28} color={colors.background} />
      </ScalePressable>
    </Animated.View>
  );
}

const fabStyles = StyleSheet.create({
  button: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
});
