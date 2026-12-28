import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, ScrollView, TouchableOpacity, View } from "react-native";

import { CheckChipGroup, toggleName } from "./CheckChipGroup";
import { FilterSection } from "./FilterSection";
import { AppButton } from "../common/AppButton";
import { CalendarPicker } from "../forms/CalendarPicker";
import { Text, TextInput, makeStyles, modalCard, modalScrim, useTheme } from "../../theme";
import { formatCurrencyInput, parseCurrencyInput } from "../../utils/currency";
import { parseDueDate } from "../../utils/dueReminders";
import { formatDateToString } from "../../utils/dates";
import {
  activeFilterKinds,
  describeFilters,
  PERIOD_PRESETS,
  presetRange,
  validateFilters,
  type FilterKind,
  type HistoryFilters,
} from "../../utils/history/historyFilters";

interface AdvancedFiltersModalProps {
  visible: boolean;
  /** Os filtros em uso: o formulário abre já preenchido com eles. */
  value: HistoryFilters;
  /** Categorias que podem ser marcadas. */
  categories: string[];
  /** Contas que podem ser marcadas. */
  accounts: string[];
  onApply: (filters: HistoryFilters) => void;
  onClose: () => void;
}

/** Valor em reais → o texto que o campo mostra ("1.250,50"); vazio para "sem limite". */
const toFieldText = (amount: number | null) => (amount === null ? "" : formatCurrencyInput(String(Math.round(amount * 100))));

/** O que a linha mostra quando não há nada escolhido nela. */
const NOTHING_CHOSEN: Record<FilterKind, string> = {
  period: "Mês selecionado",
  value: "Qualquer valor",
  categories: "Todas",
  accounts: "Todas",
};

type CalendarTarget = "from" | "to" | null;

function FiltersForm({ value, categories, accounts, onApply, onClose }: Omit<AdvancedFiltersModalProps, "visible">) {
  const theme = useTheme();
  const { colors } = theme;
  const styles = useStyles();

  const [useCustomPeriod, setUseCustomPeriod] = useState(value.period !== null);
  const [from, setFrom] = useState<string | null>(value.period?.from ?? null);
  const [to, setTo] = useState<string | null>(value.period?.to ?? null);
  const [minText, setMinText] = useState(toFieldText(value.minAmount));
  const [maxText, setMaxText] = useState(toFieldText(value.maxAmount));
  const [selected, setSelected] = useState<string[]>(value.categories);
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>(value.accounts);
  // Uma linha aberta por vez, para tudo caber na tela: a do filtro já em uso ou, sem nenhum, Categorias.
  const [openSection, setOpenSection] = useState<FilterKind | null>(activeFilterKinds(value)[0] ?? "categories");
  const [calendarFor, setCalendarFor] = useState<CalendarTarget>(null);

  const draft: HistoryFilters = {
    minAmount: parseCurrencyInput(minText),
    maxAmount: parseCurrencyInput(maxText),
    categories: selected,
    accounts: selectedAccounts,
    period: useCustomPeriod ? { from: from ?? "", to: to ?? "" } : null,
  };
  const error = validateFilters(draft);

  const section = (kind: FilterKind) => {
    const chosen = describeFilters(draft).find((chip) => chip.kind === kind);
    const isMissingDates = kind === "period" && useCustomPeriod && (from === null || to === null);
    return {
      isActive: chosen !== undefined,
      // A etiqueta vem como "Valor: até R$ 50,00"; o título da linha já diz "Valor".
      summary: isMissingDates ? "Escolha as datas" : (chosen?.label.replace(/^[^:]+: /, "") ?? NOTHING_CHOSEN[kind]),
      isOpen: openSection === kind,
      onToggle: () => setOpenSection((current) => (current === kind ? null : kind)),
    };
  };

  const reset = () => {
    setUseCustomPeriod(false);
    setFrom(null);
    setTo(null);
    setMinText("");
    setMaxText("");
    setSelected([]);
    setSelectedAccounts([]);
  };

  const applyPreset = (range: { from: string; to: string }) => {
    setUseCustomPeriod(true);
    setFrom(range.from);
    setTo(range.to);
  };

  const calendarValue = (target: "from" | "to") => parseDueDate(target === "from" ? from : to) ?? new Date();

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: modalScrim(theme, 0.6) }]}>
        <View style={[styles.card, modalCard(theme)]}>
          {/* Título e botões ficam parados; só o miolo rola, se a lista de categorias for muito grande. */}
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              Filtros avançados
            </Text>
            <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={8}>
              <Ionicons name="close" size={24} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
            <FilterSection title="Período" {...section("period")}>
              <View style={styles.row}>
                {[
                  { custom: false, label: "Mês selecionado" },
                  { custom: true, label: "Personalizado" },
                ].map((option) => {
                  const isActive = useCustomPeriod === option.custom;
                  return (
                    <TouchableOpacity
                      key={option.label}
                      style={[styles.segment, isActive && styles.segmentActive]}
                      onPress={() => setUseCustomPeriod(option.custom)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isActive }}
                      accessibilityLabel={`Período: ${option.label}`}
                    >
                      <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>{option.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {useCustomPeriod && (
                <>
                  <View style={styles.row}>
                    {(["from", "to"] as const).map((target) => {
                      const date = target === "from" ? from : to;
                      const label = target === "from" ? "De" : "Até";
                      return (
                        <TouchableOpacity
                          key={target}
                          style={styles.dateButton}
                          onPress={() => setCalendarFor(target)}
                          accessibilityRole="button"
                          accessibilityLabel={date ? `${label}: ${date}` : `${label}: escolher data`}
                        >
                          <Ionicons name="calendar-outline" size={18} color={colors.textSecondary} />
                          <View>
                            <Text style={styles.dateLabel}>{label}</Text>
                            <Text style={styles.dateValue}>{date ?? "Escolher"}</Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <View style={styles.chips}>
                    {PERIOD_PRESETS.map((preset) => (
                      <TouchableOpacity
                        key={preset.id}
                        style={styles.chip}
                        onPress={() => applyPreset(presetRange(preset.id))}
                        accessibilityRole="button"
                        accessibilityLabel={`Usar ${preset.label}`}
                      >
                        <Text style={styles.chipText}>{preset.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
            </FilterSection>

            <FilterSection title="Valor" {...section("value")}>
              <View style={styles.row}>
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>Mínimo (R$)</Text>
                  <TextInput
                    style={styles.input}
                    value={minText}
                    onChangeText={(text) => setMinText(formatCurrencyInput(text))}
                    keyboardType="numeric"
                    placeholder="0,00"
                    placeholderTextColor={colors.textPlaceholder}
                    accessibilityLabel="Valor mínimo"
                  />
                </View>
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>Máximo (R$)</Text>
                  <TextInput
                    style={styles.input}
                    value={maxText}
                    onChangeText={(text) => setMaxText(formatCurrencyInput(text))}
                    keyboardType="numeric"
                    placeholder="sem limite"
                    placeholderTextColor={colors.textPlaceholder}
                    accessibilityLabel="Valor máximo"
                  />
                </View>
              </View>
            </FilterSection>

            <FilterSection title="Categorias" {...section("categories")}>
              <CheckChipGroup
                noun="categoria"
                names={categories}
                selected={selected}
                onToggle={(name) => setSelected((current) => toggleName(current, name))}
                onClear={() => setSelected([])}
                emptyText="Nenhuma categoria cadastrada ainda."
              />
            </FilterSection>

            <FilterSection title="Contas" {...section("accounts")}>
              <CheckChipGroup
                noun="conta"
                names={accounts}
                selected={selectedAccounts}
                onToggle={(name) => setSelectedAccounts((current) => toggleName(current, name))}
                onClear={() => setSelectedAccounts([])}
                emptyText="Nenhuma conta cadastrada ainda."
              />
            </FilterSection>
          </ScrollView>

          {error && (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          )}
          <View style={styles.footer}>
            <AppButton label="Limpar tudo" onPress={reset} />
            <AppButton
              label="Aplicar filtros"
              variant="primary"
              onPress={() => {
                if (error === null) onApply(draft);
              }}
              disabled={error !== null}
              style={styles.apply}
            />
          </View>
        </View>
      </View>

      {calendarFor !== null && (
        <CalendarPicker
          visible
          value={calendarValue(calendarFor)}
          onClose={() => setCalendarFor(null)}
          onSelect={(date) => {
            const text = formatDateToString(date);
            if (calendarFor === "from") setFrom(text);
            else setTo(text);
            setCalendarFor(null);
          }}
          accentColor={colors.accent}
        />
      )}
    </Modal>
  );
}

/** Filtros avançados da busca do histórico. O formulário só existe enquanto o modal está aberto: cada abertura começa dos filtros em uso. */
export function AdvancedFiltersModal({ visible, ...rest }: AdvancedFiltersModalProps) {
  if (!visible) return null;
  return <FiltersForm {...rest} />;
}


const useStyles = makeStyles(({ colors }) => ({
  overlay: {
    flex: 1,
    // No topo: ao trocar de linha o cartão cresce só para baixo, e o teclado não cobre os campos.
    justifyContent: "flex-start",
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 16,
  },
  card: {
    flexShrink: 1,
    borderRadius: 24,
    padding: 20,
  },
  title: { color: colors.textPrimary, fontSize: 20, fontWeight: "700" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  body: { flexGrow: 0, flexShrink: 1 },
  row: { flexDirection: "row", gap: 10 },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 8,
  },
  segmentActive: { borderColor: colors.accent, backgroundColor: `${colors.accent}26` },
  segmentText: { color: colors.textSecondary, fontSize: 13, fontWeight: "600", textAlign: "center" },
  segmentTextActive: { color: colors.textPrimary },
  dateButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
    marginTop: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 12,
  },
  dateLabel: { color: colors.textMuted, fontSize: 11 },
  dateValue: { color: colors.textPrimary, fontSize: 14, fontWeight: "600" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  chipText: { color: colors.textSecondary, fontSize: 13, fontWeight: "600" },
  field: { flex: 1 },
  fieldLabel: { color: colors.textSecondary, fontSize: 12, marginBottom: 6 },
  input: {
    backgroundColor: colors.surfaceAlt,
    color: colors.textPrimary,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  error: { color: colors.expense, fontSize: 14, fontWeight: "600", lineHeight: 20, marginTop: 14 },
  footer: { flexDirection: "row", gap: 10, marginTop: 16 },
  apply: { flex: 1 },
}));
