import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { Modal, ScrollView, TouchableOpacity, View } from "react-native";

import { modalCard, modalScrim, Text, useTheme } from "../../theme";

interface ModalFormCardProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/**
 * Moldura dos formulários curtos que abrem por cima de outro (nova conta, nova categoria, transferência).
 * É um Modal nativo, então aparece até sobre um TopFormSheet. Fica no topo para o teclado não cobrir os campos.
 */
export function ModalFormCard({ visible, onClose, title, children }: ModalFormCardProps) {
  const theme = useTheme();
  const { colors } = theme;
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: modalScrim(theme, 0.6), justifyContent: "flex-start", paddingTop: 60 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ ...modalCard(theme), borderRadius: 24, marginHorizontal: 16, padding: 24 }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
            <Text
              style={{ color: colors.textPrimary, fontSize: 20, fontWeight: "bold", flex: 1, marginRight: 12 }}
              accessibilityRole="header"
            >
              {title}
            </Text>
            <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={8}>
              <Ionicons name="close" size={24} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}
