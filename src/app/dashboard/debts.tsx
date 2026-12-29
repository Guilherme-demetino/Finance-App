import { Share } from "react-native";
import Animated, {
  useAnimatedScrollHandler,
} from "react-native-reanimated";

import { DebtsList } from "../../components/debts/DebtsList";

import { useAccountFilter } from "../../context/AccountFilterContext";
import { useScrollY } from "../../context/DashboardUiContext";
import { useDebtsContext } from "../../context/DebtsContext";
import { useToday } from "../../context/PeriodContext";
import { resolveFormAccount } from "../../services/lastSelectionStorage";
import { useDashboardStyles } from "../../styles/dashboardStyles";
import { Text, useTheme } from "../../theme";
import { parseDateString } from "../../utils/dates";
import { debtReminder } from "../../utils/debts";
import { logError } from "../../utils/logger";

export default function DashboardDebtsScreen() {
  const styles = useDashboardStyles();
  const { colors } = useTheme();
  const { selectedAccount } = useAccountFilter();
  const {
    pendingDebts,
    settledDebts,
    totalToReceive,
    totalToPay,
    isLoadingDebts,
    setIsDebtModalOpen,
    setEditingDebt,
    requestSettleDebt,
    handleSettleDebt,
    handleDeleteDebt,
  } = useDebtsContext();
  const { currentDay, currentMonthNum, currentYearStr } = useToday();
  const scrollY = useScrollY();
  const today = `${currentDay}/${currentMonthNum}/${currentYearStr}`;

  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });

  return (
    <Animated.ScrollView
      onScroll={scrollHandler}
      scrollEventThrottle={16}
      contentContainerStyle={[styles.scrollContent, { paddingTop: 10 }]}
    >
      <Text style={{ color: colors.textPrimary, fontSize: 24, fontWeight: "800", letterSpacing: -0.3, marginBottom: 14 }} accessibilityRole="header">
        Dívidas
      </Text>

      <DebtsList
        pendingDebts={pendingDebts}
        settledDebts={settledDebts}
        totalToReceive={totalToReceive}
        totalToPay={totalToPay}
        isLoading={isLoadingDebts}
        onOpenAddDebt={() => setIsDebtModalOpen(true)}
        resolveAccount={() => resolveFormAccount(selectedAccount)}
        onPay={handleSettleDebt}
        onTypeAmount={requestSettleDebt}
        // A folha do próprio celular: dali vai para o WhatsApp, outro app, ou só copia o texto.
        onRemind={(debt) =>
          void Share.share({ message: debtReminder(debt, parseDateString(today)) }).catch((error) =>
            logError("Erro ao abrir o compartilhamento:", error),
          )
        }
        onEdit={setEditingDebt}
        onDeleteDebt={handleDeleteDebt}
        today={today}
      />
    </Animated.ScrollView>
  );
}
