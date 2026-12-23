import { useRouter } from "expo-router";
import { useState } from "react";

import { useAlert } from "../../../context/AlertContext";
import { resetDatabase } from "../../../database/sqlite";
import { resetBudgetAlertState } from "../../../services/notifications/budgetAlerts";
import { realBudgetAlertDeps } from "../../../services/notifications/budgetAlertsDeps";
import { syncDueReminders } from "../../../services/notifications/dueReminders";
import { realDueReminderDeps } from "../../../services/notifications/dueRemindersDeps";
import { setAppLockStatus } from "../../../services/appLock";
import { deleteAvatars } from "../../../services/photos";
import { logError } from "../../../utils/logger";
import { clearPin } from "../../../utils/security";

/** Trocar o PIN (vai para a tela de segurança) e zerar o app inteiro, com confirmação. */
export function useAppReset() {
  const router = useRouter();
  const { showAlert } = useAlert();
  const [isWipeConfirmOpen, setIsWipeConfirmOpen] = useState(false);

  const handleChangePIN = () => {
    // O PIN atual só é sobrescrito quando o novo for confirmado na tela
    // de segurança — se o usuário voltar sem concluir, nada muda.
    router.replace({ pathname: "/security", params: { mode: "change" } });
  };

  const confirmWipeData = async () => {
    setIsWipeConfirmOpen(false);
    try {
      await resetDatabase();
      await clearPin();
      deleteAvatars();
      await resetBudgetAlertState(realBudgetAlertDeps).catch((error) =>
        logError("Erro ao reiniciar os alertas de orçamento:", error),
      );
      // Sem dívidas nem parcelas, os lembretes agendados não fazem mais sentido.
      syncDueReminders(realDueReminderDeps).catch((error) =>
        logError("Erro ao cancelar os lembretes de vencimento:", error),
      );
      setAppLockStatus("locked");
      router.replace("/"); // Volta para a tela de boas-vindas
    } catch (error) {
      logError("Erro ao zerar dados:", error);
      showAlert("Erro", "Não foi possível formatar o aplicativo.");
    }
  };

  return { handleChangePIN, isWipeConfirmOpen, setIsWipeConfirmOpen, confirmWipeData };
}
