import { ActivityIndicator, TouchableOpacity, View } from "react-native";

import { ApkUpdateCard } from "../components/ApkUpdateCard";
import { SettingsRow, SettingsSection } from "../components/settings/Settings";
import { SettingsScreen } from "../components/settings/SettingsScreen";
import { CHANGELOG, type Release } from "../constants/changelog";
import { useOtaUpdates } from "../hooks/useOtaUpdates";
import { formatDateTime } from "../utils/dates";
import { formatProgress } from "../utils/updates/otaUpdates";
import { Text, makeStyles, useTheme } from "../theme";

function InfoRow({ label, value, selectable = false }: { label: string; value: string; selectable?: boolean }) {
  return <SettingsRow title={label} value={value} selectableValue={selectable} accessibilityLabel={`${label}: ${value}`} />;
}

function ReleaseList({ releases }: { releases: Release[] }) {
  const styles = useStyles();
  return (
    <>
      {releases.map((release) => (
        <View key={release.id} style={styles.release}>
          <Text style={styles.releaseTitle}>{release.title}</Text>
          <Text style={styles.releaseDate}>{release.date}</Text>
          {release.items.map((item) => (
            <Text key={item} style={styles.releaseItem}>
              • {item}
            </Text>
          ))}
        </View>
      ))}
    </>
  );
}

/** Versão em execução, verificar atualização (OTA) e o histórico de novidades. */
export default function UpdatesScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const {
    info,
    installedRelease,
    phase,
    available,
    errorMessage,
    lastCheckedAt,
    progress,
    canCheck,
    check,
    apply,
    retry,
  } = useOtaUpdates();

  const percent = formatProgress(progress);

  return (
    <SettingsScreen title="Atualizações">
      <SettingsSection title="Versão instalada" style={styles.installed}>
        <InfoRow label="Versão do app" value={info.appVersion} />
        <InfoRow label="Tipo" value={info.kindLabel} />
        <InfoRow label="Publicada em" value={formatDateTime(info.publishedAt)} />
        <InfoRow label="Canal" value={info.channel ?? "nenhum"} />
        <InfoRow label="Versão de compatibilidade" value={info.runtimeVersion ?? "nenhuma"} />
        <InfoRow label="ID da atualização" value={info.updateId ?? "nenhum"} selectable />
        {installedRelease && (
          <InfoRow
            label="Última novidade instalada"
            value={`${installedRelease.title} (${installedRelease.date})`}
          />
        )}
      </SettingsSection>

      <TouchableOpacity
        style={[styles.primaryButton, !canCheck && styles.buttonDisabled]}
        onPress={check}
        disabled={!canCheck}
      >
        {phase === "checking" ? (
          <ActivityIndicator color={colors.textOnColor} />
        ) : (
          <Text style={styles.primaryButtonText}>Verificar atualização</Text>
        )}
      </TouchableOpacity>
      {lastCheckedAt && (
        <Text style={styles.hint}>Última verificação: {formatDateTime(lastCheckedAt)}</Text>
      )}

      {info.kind === "disabled" && (
        <View style={styles.box}>
          <Text style={styles.boxText}>
            As atualizações só funcionam no app instalado, não no modo de desenvolvimento.
          </Text>
        </View>
      )}

      {phase === "up-to-date" && (
        <View style={[styles.box, styles.boxSuccess]}>
          <Text style={styles.boxTitle}>Você já está atualizado</Text>
          <Text style={styles.boxText}>
            Versão {info.appVersion}, publicada em {formatDateTime(info.publishedAt)}.
          </Text>
        </View>
      )}

      {phase === "available" && available && (
        <View style={[styles.box, styles.boxAccent]}>
          <Text style={styles.boxTitle}>
            {available.isRollback ? "Voltar para a versão de fábrica" : "Nova atualização disponível"}
          </Text>
          {available.isRollback ? (
            <Text style={styles.boxText}>
              O servidor pediu para o app voltar à versão que veio instalada. O app vai reiniciar.
            </Text>
          ) : (
            <>
              <Text style={styles.boxText}>Publicada em {formatDateTime(available.publishedAt)}.</Text>
              {available.notes.length > 0 ? (
                <View style={{ marginTop: 8 }}>
                  <Text style={styles.sectionLabel}>O que muda</Text>
                  <ReleaseList releases={available.notes} />
                </View>
              ) : (
                <Text style={[styles.boxText, { marginTop: 8 }]}>
                  Esta atualização não trouxe a lista do que mudou.
                </Text>
              )}
            </>
          )}
          <TouchableOpacity style={[styles.primaryButton, { marginTop: 12 }]} onPress={apply}>
            <Text style={styles.primaryButtonText}>Baixar e aplicar</Text>
          </TouchableOpacity>
        </View>
      )}

      {phase === "downloading" && (
        <View style={styles.box}>
          <Text style={styles.boxTitle}>Baixando a atualização…</Text>
          {progress === undefined ? (
            <ActivityIndicator color={colors.accent} style={{ marginTop: 8 }} />
          ) : (
            <>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
              </View>
              <Text style={styles.boxText}>{percent}</Text>
            </>
          )}
        </View>
      )}

      {phase === "restarting" && (
        <View style={styles.box}>
          <Text style={styles.boxTitle}>Reiniciando o app para aplicar a atualização…</Text>
        </View>
      )}

      {phase === "error" && errorMessage && (
        <View style={[styles.box, styles.boxError]}>
          <Text style={styles.boxTitle}>Algo deu errado</Text>
          <Text style={styles.boxText}>{errorMessage}</Text>
          <TouchableOpacity style={[styles.secondaryButton, { marginTop: 12 }]} onPress={retry}>
            <Text style={styles.secondaryButtonText}>Tentar de novo</Text>
          </TouchableOpacity>
        </View>
      )}

      <ApkUpdateCard currentVersion={info.appVersion} />

      <Text style={styles.sectionTitle}>Histórico de novidades</Text>
      <ReleaseList releases={[...CHANGELOG].reverse()} />
    </SettingsScreen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  installed: { marginBottom: 16 },
  primaryButton: {
    backgroundColor: colors.accent,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryButtonText: { color: colors.textOnColor, fontSize: 16, fontWeight: "700" },
  secondaryButton: {
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryButtonText: { color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
  buttonDisabled: { opacity: 0.4 },
  hint: { color: colors.textMuted, fontSize: 12, textAlign: "center", marginTop: 8 },
  box: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  boxSuccess: { borderColor: colors.income },
  boxAccent: { borderColor: colors.accent },
  boxError: { borderColor: colors.expense },
  boxTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: "700" },
  boxText: { color: colors.textMuted, fontSize: 14, marginTop: 4, lineHeight: 20 },
  sectionLabel: { color: colors.textPrimary, fontSize: 14, fontWeight: "700", marginBottom: 4 },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
    marginTop: 28,
    marginBottom: 8,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surfaceAlt,
    marginTop: 12,
    overflow: "hidden",
  },
  progressFill: { height: 8, backgroundColor: colors.accent },
  release: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  releaseTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: "700" },
  releaseDate: { color: colors.textMuted, fontSize: 12, marginBottom: 6 },
  releaseItem: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: 2 },
}));
