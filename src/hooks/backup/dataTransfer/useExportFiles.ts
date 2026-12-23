import * as Print from "expo-print";

import { useAlert } from "../../../context/AlertContext";
import { usePeriod } from "../../../context/PeriodContext";
import { useProfile } from "../../../context/ProfileContext";
import { useTransactionsData } from "../../../context/TransactionsContext";
import { getAllTransactions } from "../../../database/transactions";
import { CSV_FILE_PREFIX, shareFile, writeCacheFile } from "../../../services/backup/shareFile";
import { buildTransactionsCsv, buildTransactionsHtmlReport } from "../../../utils/export";
import { logError } from "../../../utils/logger";

/** Exportar o mês em PDF (relatório para imprimir) e todas as transações em CSV. */
export function useExportFiles() {
  const { showAlert } = useAlert();
  const { selectedMonth, selectedYear } = usePeriod();
  const { userName } = useProfile();
  const { transactions, totalIncome, totalExpense, totalBalance } = useTransactionsData();

  const handleExportPDF = async () => {
    try {
      if (transactions.length === 0) {
        showAlert("Atenção", "Não há transações neste período para exportar.");
        return;
      }

      const htmlContent = buildTransactionsHtmlReport({
        userName,
        selectedMonth,
        selectedYear,
        totalIncome,
        totalExpense,
        totalBalance,
        transactions,
      });

      await Print.printAsync({ html: htmlContent });
    } catch (error) {
      logError("Erro ao gerar PDF:", error);
      showAlert("Erro", "Não foi possível gerar o arquivo PDF.");
    }
  };

  const handleExportCSV = async () => {
    try {
      const allTransactions = await getAllTransactions();

      if (!allTransactions || allTransactions.length === 0) {
        showAlert("Atenção", "Não há transações para exportar.");
        return;
      }

      const csvContent = buildTransactionsCsv(allTransactions);

      const file = writeCacheFile(`${CSV_FILE_PREFIX}${Date.now()}.csv`, csvContent);
      const shared = await shareFile(file, {
        mimeType: "text/csv",
        dialogTitle: "Exportar backup em CSV",
        UTI: "public.comma-separated-values-text",
      });
      if (!shared) {
        showAlert(
          "Erro",
          "O compartilhamento não está disponível neste dispositivo.",
        );
      }
    } catch (error) {
      logError("Erro ao gerar CSV:", error);
      showAlert("Erro", "Não foi possível gerar o arquivo CSV.");
    }
  };

  return { handleExportPDF, handleExportCSV };
}
