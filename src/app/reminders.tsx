import { TouchableOpacity, View } from "react-native";

import { BudgetAlertsCard } from "../components/BudgetAlertsCard";
import { useDueReminders } from "../hooks/useDueReminders";
import { SettingsBlock, SettingsFooter, SettingsRow, SettingsSection, SettingsSwitch } from "../components/settings/Settings";
import { SettingsScreen } from "../components/settings/SettingsScreen";
import { makeStyles, Text } from "../theme";
import {
  DAYS_BEFORE_OPTIONS,
  formatReminderTime,
  HOUR_OPTIONS,
  reminderDaysLabel,
  reminderHourLabel,
} from "../utils/dueReminders";

// Quantos dos próximos avisos aparecem na tela.
const UPCOMING_SHOWN = 5;

/** Lembretes de contas a vencer (antecedência, horário, próximos avisos e um teste) e alertas de orçamento. */
export default function RemindersScreen() {
  const styles = useStyles();
  const { snapshot, isBusy, notice, setEnabled, setDaysBefore, setHour, sendTest, openSystemSettings } =
    useDueReminders();

  const enabled = snapshot?.settings.enabled ?? false;
  // Ligado no app, mas o Android bloqueou as notificações: nada chega até liberar.
  const blocked = enabled && snapshot !== null && !snapshot.permission.granted;
  const hiddenCount = snapshot ? snapshot.upcoming.length - UPCOMING_SHOWN : 0;

  return (
    <SettingsScreen title="Lembretes e alertas">
      <SettingsSection title="Contas a vencer">
        <SettingsRow
          icon="notifications-outline"
          title="Avisar antes de vencer"
          subtitle="Uma notificação neste aparelho antes do vencimento de uma dívida, de uma parcela ou de uma despesa recorrente. Funciona sem internet."
          right={
            <SettingsSwitch
              value={enabled}
              onValueChange={setEnabled}
              disabled={snapshot === null || isBusy}
              accessibilityLabel="Avisar antes de vencer"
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
            As notificações estão bloqueadas para o app no Android, então nenhum lembrete chega.
          </Text>
          <TouchableOpacity style={styles.secondaryButton} onPress={openSystemSettings} accessibilityRole="button">
            <Text style={styles.secondaryText}>Abrir configurações do Android</Text>
          </TouchableOpacity>
        </View>
      )}

      {snapshot !== null && (
        <>
          <SettingsSection title="Quando avisar">
            <SettingsBlock style={styles.chipRow}>
              {DAYS_BEFORE_OPTIONS.map((days) => {
                const selected = snapshot.settings.daysBefore === days;
                return (
                  <TouchableOpacity
                    key={days}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => setDaysBefore(days)}
                    disabled={isBusy}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Avisar ${reminderDaysLabel(days)}`}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{reminderDaysLabel(days)}</Text>
                  </TouchableOpacity>
                );
              })}
            </SettingsBlock>
          </SettingsSection>

          <SettingsSection
            title="Horário"
            footer="Se o horário de aviso de uma conta já passou, o aviso vem no dia do vencimento. Contas já vencidas aparecem só nos avisos do Início."
          >
            <SettingsBlock style={styles.chipRow}>
              {HOUR_OPTIONS.map((hour) => {
                const selected = snapshot.settings.hour === hour;
                return (
                  <TouchableOpacity
                    key={hour}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => setHour(hour)}
                    disabled={isBusy}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Avisar às ${reminderHourLabel(hour)}`}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{reminderHourLabel(hour)}</Text>
                  </TouchableOpacity>
                );
              })}
            </SettingsBlock>
          </SettingsSection>

          <SettingsSection
            title="Próximos avisos"
            footer={
              hiddenCount > 0 || (!enabled && snapshot.upcoming.length > 0) ? (
                <>
                  {hiddenCount > 0 && (
                    <SettingsFooter>
                      e mais {hiddenCount} aviso{hiddenCount === 1 ? "" : "s"}
                    </SettingsFooter>
                  )}
                  {!enabled && snapshot.upcoming.length > 0 && (
                    <SettingsFooter>Ligue &quot;Avisar antes de vencer&quot; para receber esses avisos.</SettingsFooter>
                  )}
                </>
              ) : undefined
            }
          >
            {snapshot.upcoming.length === 0 ? (
              <SettingsBlock>
                <Text style={styles.hint}>
                  Nenhuma conta a vencer nos próximos 60 dias. Cadastre uma dívida com data de vencimento, uma compra
                  parcelada ou uma despesa recorrente.
                </Text>
              </SettingsBlock>
            ) : (
              snapshot.upcoming
                .slice(0, UPCOMING_SHOWN)
                .map((reminder) => (
                  <SettingsRow
                    key={reminder.id}
                    icon="calendar-outline"
                    title={reminder.title}
                    subtitle={formatReminderTime(reminder.fireAt)}
                  />
                ))
            )}
          </SettingsSection>

          <TouchableOpacity
            style={[styles.secondaryButton, styles.testButton, isBusy && styles.disabled]}
            onPress={sendTest}
            disabled={isBusy}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryText}>Enviar notificação de teste</Text>
          </TouchableOpacity>
        </>
      )}

      <View style={styles.alertsSection}>
        <BudgetAlertsCard />
      </View>
    </SettingsScreen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  hint: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  noticeBox: {
    backgroundColor: `${colors.expense}26`,
    borderColor: colors.expense,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 24,
  },
  noticeText: { color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  // Fichas em pílula; a escolhida fica na cor do texto, como os filtros do Histórico.
  chip: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 44,
    justifyContent: "center",
  },
  chipSelected: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  chipText: { color: colors.textPrimary, fontSize: 14, fontWeight: "600" },
  chipTextSelected: { color: colors.background },
  secondaryButton: {
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 12,
  },
  testButton: { marginTop: 0 },
  secondaryText: { color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
  disabled: { opacity: 0.4 },
  alertsSection: { marginTop: 8 },
}));
