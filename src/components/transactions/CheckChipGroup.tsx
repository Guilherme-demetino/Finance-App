import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity, View } from "react-native";

import { Text, makeStyles, useTheme } from "../../theme";

/** Mesmo nome sem diferenciar maiúsculas e espaços nas pontas ("mercado " = "Mercado"). */
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Marca ou desmarca um nome na lista (sem diferenciar maiúsculas e espaços nas pontas). */
export const toggleName = (current: string[], name: string) =>
  current.some((item) => sameName(item, name))
    ? current.filter((item) => !sameName(item, name))
    : [...current, name];

interface CheckChipGroupProps {
  title: string;
  /** "categoria" / "conta": vai nos rótulos de acessibilidade ("Categoria Mercado", "Desmarcar todas as contas"). */
  noun: "categoria" | "conta";
  names: string[];
  selected: string[];
  onToggle: (name: string) => void;
  onClear: () => void;
  emptyText: string;
}

/** Seção de fichas marcáveis (categorias ou contas), com "Desmarcar (n)" e a explicação embaixo. */
export function CheckChipGroup({ title, noun, names, selected, onToggle, onClear, emptyText }: CheckChipGroupProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const label = noun.charAt(0).toUpperCase() + noun.slice(1);
  return (
    <>
      <View style={styles.sectionRow}>
        <Text style={styles.section}>{title}</Text>
        {selected.length > 0 && (
          <TouchableOpacity onPress={onClear} accessibilityRole="button" accessibilityLabel={`Desmarcar todas as ${noun}s`}>
            <Text style={styles.link}>Desmarcar ({selected.length})</Text>
          </TouchableOpacity>
        )}
      </View>
      {names.length === 0 ? (
        <Text style={styles.hint}>{emptyText}</Text>
      ) : (
        <View style={styles.chips}>
          {names.map((name) => {
            const checked = selected.some((item) => sameName(item, name));
            return (
              <TouchableOpacity
                key={name}
                style={[styles.chip, checked && styles.chipChecked]}
                onPress={() => onToggle(name)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                accessibilityLabel={`${label} ${name}`}
              >
                {checked && <Ionicons name="checkmark" size={14} color={colors.accent} />}
                <Text style={[styles.chipText, checked && styles.chipTextChecked]}>{name}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
      <Text style={styles.hint}>Marque quantas quiser: aparecem as transações de qualquer uma delas.</Text>
    </>
  );
}

type CalendarTarget = "from" | "to" | null;

const useStyles = makeStyles(({ colors }) => ({
  section: { color: colors.textPrimary, fontSize: 15, fontWeight: "700", marginTop: 18, marginBottom: 8 },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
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
  chipChecked: { borderColor: colors.accent, backgroundColor: `${colors.accent}26` },
  chipText: { color: colors.textSecondary, fontSize: 13, fontWeight: "600" },
  chipTextChecked: { color: colors.textPrimary },
  hint: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 8 },
  link: { color: colors.accent, fontSize: 13, fontWeight: "600" },
}));
