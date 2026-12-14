import { File } from "expo-file-system";
import { useState } from "react";

import { useAlert } from "../../../context/AlertContext";
import { useTransactionsMutations } from "../../../context/TransactionsContext";
import { getAllTransactions, importTransactions } from "../../../database/transactions";
import { BACKUP_FORMAT } from "../../../utils/backup/backup";
import { ignoreCardPayments } from "../../../utils/creditCards/cardImport";
import { logError } from "../../../utils/logger";
import { decodeText } from "../../../utils/statements/fileText";
import type { CsvImportPlan } from "../../../utils/statements/importCsv";
import { planImportFromBytes } from "../../../utils/statements/statementImport";

/** Importar extrato (CSV, OFX ou PDF do banco): ler, conferir o que é novo e lançar na conta escolhida. */
export function useStatementImport() {
  const { showAlert } = useAlert();
  const { refreshTransactions } = useTransactionsMutations();
  const [pendingImport, setPendingImport] = useState<CsvImportPlan | null>(null);
  const [isReading, setIsReadingImport] = useState(false);

  const handleImportFile = async () => {
    try {
      const picked = await File.pickFileAsync({ mimeTypes: "*/*" });
      if (picked.canceled) return;

      setIsReadingImport(true);
      const bytes = new Uint8Array(await picked.result.arrayBuffer());

      // Um backup completo não é extrato: em vez de "formato desconhecido", diz o caminho certo.
      const head = decodeText(bytes.slice(0, 200));
      if (head.trimStart().startsWith("{") && head.includes(BACKUP_FORMAT)) {
        showAlert(
          "Esse é um backup completo",
          'Para usar esse arquivo, abra o menu e escolha "Restaurar backup".',
        );
        return;
      }
      const existing = await getAllTransactions();
      const result = await planImportFromBytes(bytes, existing);

      if (!result.ok) {
        showAlert("Arquivo inválido", result.error);
        return;
      }

      // O pagamento da fatura do cartão só vira despesa quando é pago na aba Cartões: aqui fica de fora.
      const plan = ignoreCardPayments(result.plan);
      if (plan.toImport.length === 0) {
        showAlert(
          "Nada para importar",
          plan.totalRows === 0
            ? plan.ignoredTransfers
              ? "O arquivo só tem movimentações de caixinha/investimento, que não são importadas."
              : "O arquivo não tem nenhuma transação."
            : (plan.cardPaymentsIgnored
                ? `O arquivo só tem pagamento de fatura de cartão, que entra quando você paga a fatura na aba Cartões${plan.duplicates > 0 ? ", e transações que já estão no app" : ""}.`
                : `Todas as transações válidas do arquivo já estão no app${plan.invalid > 0 ? ` (${plan.invalid} linhas inválidas foram ignoradas)` : ""}.`),
        );
        return;
      }

      setPendingImport(plan);
    } catch (error) {
      logError("Erro ao ler o arquivo de importação:", error);
      showAlert("Erro", "Não foi possível ler o arquivo selecionado.");
    } finally {
      setIsReadingImport(false);
    }
  };

  const confirmImport = async (account: string) => {
    const plan = pendingImport;
    setPendingImport(null);
    if (!plan) return;

    try {
      await importTransactions(plan.toImport.map((row) => ({ ...row, account })));
      await refreshTransactions();
      showAlert(
        "Sucesso",
        `${plan.toImport.length} ${plan.toImport.length === 1 ? "transação importada" : "transações importadas"} com sucesso.`,
      );
    } catch (error) {
      logError("Erro ao importar backup:", error);
      showAlert("Erro", "Não foi possível importar as transações.");
    }
  };

  return { handleImportFile, pendingImport, setPendingImport, confirmImport, isReading };
}
