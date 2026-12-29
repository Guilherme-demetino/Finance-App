import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, TouchableOpacity, View } from "react-native";

import { Text, useTheme } from "../../theme";
import { ChoiceTabs } from "../forms/ChoiceTabs";
import { FormGroup } from "../forms/FormField";
import type { TitleSuggestion } from "../../utils/titleSuggestions";

interface ReceiptScanButtonsProps {
  isScanning: boolean;
  error: string | null;
  onCamera: () => void;
  onLibrary: () => void;
}

/** "Fotografar recibo" e o botão da galeria, com a explicação e o erro da leitura. */
export function ReceiptScanButtons({ isScanning, error, onCamera, onLibrary }: ReceiptScanButtonsProps) {
  const { colors } = useTheme();
  const button = {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: 6,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingVertical: 10,
    opacity: isScanning ? 0.6 : 1,
  };
  return (
    <View style={{ marginBottom: 16 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TouchableOpacity onPress={onCamera} disabled={isScanning} style={[button, { flex: 1 }]} accessibilityRole="button">
          <Ionicons name="camera-outline" size={16} color={colors.textPrimary} />
          <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: "600" }}>Fotografar recibo</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onLibrary}
          disabled={isScanning}
          style={[button, { paddingHorizontal: 14 }]}
          accessibilityRole="button"
          accessibilityLabel="Escolher foto do recibo na galeria"
        >
          {isScanning ? (
            <ActivityIndicator size="small" color={colors.textPrimary} />
          ) : (
            <Ionicons name="image-outline" size={16} color={colors.textPrimary} />
          )}
        </TouchableOpacity>
      </View>
      <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 6 }}>
        Lê o valor, a data e a loja do recibo. Dá para conferir e mudar tudo antes de salvar.
      </Text>
      {error && <Text style={{ color: colors.expense, fontSize: 12, marginTop: 6 }}>{error}</Text>}
    </View>
  );
}

interface SeriesScopeFieldProps {
  applyToFollowing: boolean;
  setApplyToFollowing: (value: boolean) => void;
}

/** Ao editar uma ocorrência de série: a mudança vale só para ela ou também para as próximas. */
export function SeriesScopeField({ applyToFollowing, setApplyToFollowing }: SeriesScopeFieldProps) {
  const { colors } = useTheme();
  return (
    <FormGroup
      label="Aplicar a mudança em"
      hint={applyToFollowing ? "Nas próximas muda só o que você alterar aqui. A marca de paga ou recebida vale só para esta." : null}
      style={{ marginBottom: 24 }}
    >
      {/* Os botões já trazem espaço embaixo; aqui a explicação fica junto deles. */}
      <View style={{ marginBottom: -12 }}>
        <ChoiceTabs
          value={applyToFollowing ? "following" : "single"}
          onSelect={(scope) => setApplyToFollowing(scope === "following")}
          options={[
            { key: "single", label: "Só esta", color: colors.accent },
            { key: "following", label: "Esta e as próximas", color: colors.accent },
          ]}
        />
      </View>
    </FormGroup>
  );
}

interface TitleSuggestionsProps {
  suggestions: TitleSuggestion[];
  onPick: (suggestion: TitleSuggestion) => void;
}

/** Fichas com lançamentos parecidos, logo abaixo do título: tocar preenche título, tipo, categoria e conta. */
export function TitleSuggestions({ suggestions, onPick }: TitleSuggestionsProps) {
  const { colors } = useTheme();
  if (suggestions.length === 0) return null;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: -6, marginBottom: 16 }}>
      {suggestions.map((item) => (
        <TouchableOpacity
          key={`${item.type}:${item.title}`}
          onPress={() => onPick(item)}
          accessibilityRole="button"
          accessibilityLabel={`Usar ${item.title}, ${item.type === "income" ? "receita" : "despesa"}, ${item.category}`}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            maxWidth: "100%",
            backgroundColor: colors.surfaceAlt,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 999,
            paddingHorizontal: 12,
            paddingVertical: 8,
          }}
        >
          <Ionicons name="time-outline" size={14} color={item.type === "income" ? colors.income : colors.expense} />
          <Text style={{ color: colors.textPrimary, fontSize: 13, flexShrink: 1 }} numberOfLines={1}>
            {`${item.title} · ${item.category}`}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}
