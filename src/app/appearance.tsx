import type { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { TouchableOpacity, View } from "react-native";

import { SettingsBlock, SettingsRow, SettingsSection, SettingsSwitch } from "../components/settings/Settings";
import { SettingsScreen } from "../components/settings/SettingsScreen";

import {
  DEFAULT_PREFERENCES,
  FONT_SCALE_OPTIONS,
  makeStyles,
  Text,
  useTheme,
  useThemeActions,
  type ThemeMode,
} from "../theme";

const MODE_OPTIONS: {
  value: ThemeMode;
  label: string;
  hint: string;
  icon: ComponentProps<typeof Ionicons>["name"];
}[] = [
  { value: "dark", label: "Escuro", hint: "Fundo escuro, o visual de sempre do app.", icon: "moon-outline" },
  { value: "light", label: "Claro", hint: "Fundo claro, bom para ambientes iluminados.", icon: "sunny-outline" },
  { value: "system", label: "Automático", hint: "Segue o tema do Android (escuro ou claro).", icon: "phone-portrait-outline" },
];

/** Tema, alto contraste e tamanho da letra. Cada mudança vale na hora e fica salva. */
export default function AppearanceScreen() {
  const styles = useStyles();
  const { colors, mode, highContrast, fontScale } = useTheme();
  const { setMode, setHighContrast, setFontScale } = useThemeActions();

  const reset = () => {
    setMode(DEFAULT_PREFERENCES.mode);
    setHighContrast(DEFAULT_PREFERENCES.highContrast);
    setFontScale(DEFAULT_PREFERENCES.fontScale);
  };

  const isDefault =
    mode === DEFAULT_PREFERENCES.mode &&
    highContrast === DEFAULT_PREFERENCES.highContrast &&
    fontScale === DEFAULT_PREFERENCES.fontScale;

  return (
    <SettingsScreen title="Aparência e acessibilidade">
      <SettingsSection title="Tema">
        {MODE_OPTIONS.map((option) => (
          <SettingsRow
            key={option.value}
            icon={option.icon}
            title={option.label}
            subtitle={option.hint}
            selected={mode === option.value}
            onPress={() => setMode(option.value)}
            accessibilityLabel={`Tema ${option.label}. ${option.hint}`}
          />
        ))}
      </SettingsSection>

      <SettingsSection title="Acessibilidade">
        <SettingsRow
          icon="contrast-outline"
          title="Alto contraste"
          subtitle="Cores mais fortes, texto mais nítido e bordas mais visíveis, no tema escuro ou no claro."
          right={
            <SettingsSwitch value={highContrast} onValueChange={setHighContrast} accessibilityLabel="Alto contraste" />
          }
        />
      </SettingsSection>

      <SettingsSection
        title="Tamanho da letra"
        footer="Soma-se ao tamanho de letra definido nas configurações do Android."
      >
        {FONT_SCALE_OPTIONS.map((option) => (
          <SettingsRow
            key={option.value}
            title={option.label}
            subtitle={`${Math.round(option.value * 100)}%`}
            selected={fontScale === option.value}
            onPress={() => setFontScale(option.value)}
            accessibilityLabel={`Tamanho da letra ${option.label}`}
          />
        ))}
      </SettingsSection>

      <SettingsSection title="Pré-visualização">
        <SettingsBlock>
          <View style={styles.preview}>
            <Text style={styles.previewTitle}>Saldo do mês</Text>
            <Text style={styles.previewText}>Assim os textos aparecem no app.</Text>
            <View style={styles.previewRow}>
              <Text style={[styles.previewValue, { color: colors.income }]}>+ R$ 1.500,00</Text>
              <Text style={[styles.previewValue, { color: colors.expense }]}>- R$ 350,50</Text>
            </View>
            <View style={styles.previewButton}>
              <Text style={styles.previewButtonText}>Botão de exemplo</Text>
            </View>
          </View>
        </SettingsBlock>
      </SettingsSection>

      <TouchableOpacity
        style={[styles.resetButton, isDefault && styles.resetDisabled]}
        onPress={reset}
        disabled={isDefault}
        accessibilityRole="button"
      >
        <Text style={styles.resetText}>Restaurar padrão</Text>
      </TouchableOpacity>
    </SettingsScreen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  preview: {
    backgroundColor: colors.background,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  previewTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: "700" },
  previewText: { color: colors.textSecondary, fontSize: 14, marginTop: 2 },
  previewRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  previewValue: { fontSize: 15, fontWeight: "700" },
  previewButton: {
    backgroundColor: colors.accent,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: "center",
    marginTop: 12,
  },
  previewButtonText: { color: colors.textOnColor, fontSize: 15, fontWeight: "700" },
  resetButton: {
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  resetDisabled: { opacity: 0.4 },
  resetText: { color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
}));
