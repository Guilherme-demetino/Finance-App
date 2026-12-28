import { useMonthInsights } from "../../hooks/useMonthInsights";
import { FinancialHealthCard } from "../overview/FinancialHealthCard";

/** Liga a saúde financeira aos dados do painel (ver useMonthInsights). */
export function FinancialHealthContainer() {
  const { health } = useMonthInsights();
  return <FinancialHealthCard health={health} />;
}
