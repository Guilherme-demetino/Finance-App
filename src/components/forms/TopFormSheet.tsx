import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useRegisterFormSheet } from "../../context/FormSheetHostContext";
import { useBackToClose } from "../../hooks/useBackToClose";
import { Text, modalCard, modalScrim, useTheme } from "../../theme";

interface TopFormSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  /** Entra no lugar do título, ao lado do X. */
  header?: ReactNode;
  /** Parte de baixo, sempre à vista: só o miolo rola. */
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * Formulário em cartão ancorado no topo da tela — mesmo padrão do modal de
 * nova transação do dashboard. Ocupa a altura que precisa (até o fim da tela, com margem) e,
 * se o formulário for maior, rola por dentro do cartão. Como fica em cima (e não colado embaixo), o
 * teclado não cobre os campos. Não é um Modal nativo: é uma camada absoluta
 * dentro da própria tela, então o Android redimensiona junto com o teclado.
 */
export function TopFormSheet({
  visible,
  onClose,
  title,
  header,
  footer,
  children,
}: TopFormSheetProps) {
  const theme = useTheme();
  const { colors } = theme;
  // Dentro do dashboard, esconde a barra de abas flutuante e o "+" enquanto o formulário está aberto.
  useRegisterFormSheet(visible);
  useBackToClose(visible, onClose);

  if (!visible) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: modalScrim(theme, 0.6),
        justifyContent: "flex-start",
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 24,
        zIndex: 999,
        elevation: 999,
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flexShrink: 1 }}
      >
        {/*
          O cartão é a moldura (fundo, contorno e cantos arredondados embaixo também) e só o miolo rola.
          Antes o fundo ficava no conteúdo rolável: num formulário comprido o cartão parecia cortado no
          meio, sem a borda de baixo. O título e o X ficam fixos no topo enquanto o resto rola.
        */}
        <Animated.View
          entering={FadeInDown.duration(250).springify().damping(18)}
          style={{
            ...modalCard(theme),
            borderRadius: 24,
            overflow: "hidden",
            flexShrink: 1,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              paddingHorizontal: 24,
              paddingTop: 24,
              paddingBottom: 16,
            }}
          >
            {header ?? (
              <Text
                style={{ color: colors.textPrimary, fontSize: 20, fontWeight: "bold", flex: 1, marginRight: 12 }}
                accessibilityRole="header"
              >
                {title}
              </Text>
            )}
            <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={8}>
              <Ionicons name="close" size={24} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: footer ? 14 : 24 }}
          >
            {children}
          </ScrollView>
          {footer ? <View style={{ paddingHorizontal: 24, paddingBottom: 12 }}>{footer}</View> : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}
