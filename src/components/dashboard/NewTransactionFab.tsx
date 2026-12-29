import { Ionicons } from "@expo/vector-icons";
import { usePathname } from "expo-router";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { ScalePressable } from "../common/ScalePressable";
import { useDebtsContext } from "../../context/DebtsContext";
import { useScrollY } from "../../context/DashboardUiContext";
import { useTransactionActions } from "../../context/TransactionFormContext";
import { useFabLayout } from "../../hooks/useFabLayout";
import { useDashboardStyles } from "../../styles/dashboardStyles";
import { useTheme } from "../../theme";
import { FAB_SHOWN, nextFabScroll } from "../../utils/fabScroll";

/** Botão "+" flutuante; no Início dá lugar às ações rápidas, e em Dívidas cria uma dívida. */
export function NewTransactionFab() {
  const { isVisible, bottom } = useFabLayout();
  const pathname = usePathname();
  if (!isVisible) return null;
  return pathname === "/dashboard/debts" ? <DebtFab bottom={bottom} /> : <TransactionFab bottom={bottom} />;
}

// Só usa as ações (estáveis), então nunca re-renderiza por dados.
function TransactionFab({ bottom }: { bottom: number }) {
  const { openNewTransactionModal } = useTransactionActions();
  return <Fab bottom={bottom} label="Nova transação" onPress={openNewTransactionModal} />;
}

function DebtFab({ bottom }: { bottom: number }) {
  const { setIsDebtModalOpen } = useDebtsContext();
  return <Fab bottom={bottom} label="Nova dívida" onPress={() => setIsDebtModalOpen(true)} />;
}

function Fab({ bottom, label, onPress }: { bottom: number; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useDashboardStyles();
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
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <Ionicons name="add" size={28} color={colors.background} />
      </ScalePressable>
    </Animated.View>
  );
}

const fabStyles = StyleSheet.create({
  button: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
});
