import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { ScrollView, TouchableOpacity, View } from "react-native";

import { SkeletonCard } from "../../components/common/Skeleton";
import { FinancialHealthContainer } from "../../components/dashboard/FinancialHealthContainer";
import { AnnualPanoramaCard } from "../../components/overview/AnnualPanoramaCard";
import { GeneralBalanceCard } from "../../components/overview/GeneralBalanceCard";
import { MonthComparisonCard } from "../../components/overview/MonthComparisonCard";
import { MonthProjectionCard } from "../../components/overview/MonthProjectionCard";
import { useBudgetData } from "../../context/BudgetContext";
import { usePanorama } from "../../context/DashboardUiContext";
import { usePeriod } from "../../context/PeriodContext";
import { useTransactionsData } from "../../context/TransactionsContext";
import { useLoadingPlaceholder } from "../../hooks/useLoadingPlaceholder";
import { useMonthInsights } from "../../hooks/useMonthInsights";
import { DASHBOARD_BOTTOM_SPACE } from "../../styles/dashboardStyles";
import { makeStyles, Text, useTheme } from "../../theme";

/** Análises do mês mostrado: os detalhes por trás do "Resumo" do Início. */
export default function AnalysisScreen() {
  const router = useRouter();
  const styles = useStyles();
  const { colors } = useTheme();
  const { selectedMonth } = usePeriod();
  const { totalIncome, totalExpense, formattedTransactions, isLoadingTransactions } = useTransactionsData();
  const { comparison, isLoadingComparison } = useBudgetData();
  const { projection } = useMonthInsights();
  const { openLandscapePanorama } = usePanorama();
  const showPlaceholder = useLoadingPlaceholder(isLoadingTransactions, formattedTransactions.length > 0);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/dashboard");
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <TouchableOpacity onPress={goBack} style={styles.back} accessibilityRole="button" accessibilityLabel="Voltar">
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title} accessibilityRole="header">
          Análises
        </Text>
      </View>

      <FinancialHealthContainer />

      {projection ? <MonthProjectionCard projection={projection} /> : null}

      {showPlaceholder ? (
        <SkeletonCard rows={4} />
      ) : (
        <GeneralBalanceCard totalIncome={totalIncome} totalExpense={totalExpense} transactions={formattedTransactions} />
      )}

      <MonthComparisonCard comparison={comparison} isLoading={isLoadingComparison} selectedMonth={selectedMonth} />

      <AnnualPanoramaCard onPress={openLandscapePanorama} />
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  content: { padding: 24, paddingTop: 10, paddingBottom: DASHBOARD_BOTTOM_SPACE },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 12, marginLeft: -8 },
  back: { padding: 8, marginRight: 4 },
  title: { flex: 1, color: colors.textPrimary, fontSize: 20, fontWeight: "700" },
}));
