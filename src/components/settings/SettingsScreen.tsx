import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Text, makeStyles, useTheme } from "../../theme";

interface SettingsScreenProps {
  title: string;
  children: ReactNode;
  /** Fora da rolagem (modais da tela, por exemplo). */
  after?: ReactNode;
  /** Sem rolagem própria: a tela cuida do conteúdo (ex.: estado vazio centralizado). */
  scroll?: boolean;
}

/**
 * Moldura das telas de configuração abertas pelo menu do perfil: botão redondo de voltar,
 * título curto e o conteúdo rolando. Voltar sem tela anterior (aberta por link) leva ao painel.
 */
export function SettingsScreen({ title, children, after = null, scroll = true }: SettingsScreenProps) {
  const router = useRouter();
  const styles = useStyles();
  const { colors } = useTheme();

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/dashboard");
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={goBack}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          hitSlop={8}
        >
          <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
      </View>
      {scroll ? <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView> : children}
      {after}
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerTitle: { flex: 1, color: colors.textPrimary, fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  content: { padding: 16, paddingBottom: 48 },
}));
