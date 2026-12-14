import { TouchableOpacity, View } from "react-native";
import { SettingsRow, SettingsSection, SettingsSwitch } from "./settings/Settings";

import { useBudgetAlerts } from "../hooks/useBudgetAlerts";
import { makeStyles, Text } from "../theme";
import { WARNING_THRESHOLD } from "../utils/alerts";

/**
 * Alertas de orçamento: uma notificação na hora em que o gasto do mês numa categoria (ou no
 * orçamento do mês) chega perto do limite ou passa dele. Vive na tela de lembretes.
 */
export function BudgetAlertsCard() {
  const styles = useStyles();
  const { snapshot, isBusy, notice, setEnabled, sendTest, openSystemSettings } = useBudgetAlerts();

  const enabled = snapshot?.enabled ?? false;
  // Ligado no app, mas o Android bloqueou as notificações: nada chega até liberar.
  const blocked = enabled && snapshot !== null && !snapshot.permitted;

  return (
    <View>
      <SettingsSection
        title="Orçamento"
        footer="Cada aviso vem uma vez por mês e por categoria. Só avisa o que acontecer depois de ligar: o que já estava perto do limite não vira aviso."
      >
        <SettingsRow
          icon="pie-chart-outline"
          title="Alertas de orçamento"
          subtitle={`Uma notificação na hora em que uma categoria chega a ${Math.round(WARNING_THRESHOLD * 100)}% da meta do mês ou passa dela. Vale também para o orçamento do mês e usa os mesmos números dos avisos do Início.`}
          right={
            <SettingsSwitch
              value={enabled}
              onValueChange={setEnabled}
              disabled={snapshot === null || isBusy}
              accessibilityLabel="Alertas de orçamento"
            />
          }
        />
      </SettingsSection>

      {notice !== null && (
        <View style={styles.noticeBox} accessibilityRole="alert">
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      )}

      {blocked && (
        <View style={styles.noticeBox} accessibilityRole="alert">
          <Text style={styles.noticeText}>
            As notificações estão bloqueadas para o app no Android, então nenhum alerta chega.
          </Text>
          <TouchableOpacity style={styles.button} onPress={openSystemSettings} accessibilityRole="button">
            <Text style={styles.buttonText}>Abrir configurações do Android</Text>
          </TouchableOpacity>
        </View>
      )}

      {snapshot !== null && (
        <TouchableOpacity
          style={[styles.button, isBusy && styles.disabled]}
          onPress={sendTest}
          disabled={isBusy}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>Enviar alerta de teste</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  noticeBox: {
    backgroundColor: `${colors.expense}26`,
    borderColor: colors.expense,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 24,
  },
  noticeText: { color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  button: {
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 4,
  },
  buttonText: { color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
  disabled: { opacity: 0.4 },
}));
