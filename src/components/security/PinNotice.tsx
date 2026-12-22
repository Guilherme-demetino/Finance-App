import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { View } from "react-native";

import { Text, makeStyles, useTheme } from "../../theme";

/** Aviso no lugar do teclado do PIN (não deu para ler, PIN sumiu), com os botões do que fazer. */
export function PinNotice({ title, message, children }: { title: string; message: string; children: ReactNode }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <>
      <Ionicons name="alert-circle-outline" size={48} color={colors.expense} style={{ marginBottom: 16 }} />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      <View style={styles.actions}>{children}</View>
    </>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  title: {
    color: colors.textPrimary,
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: 8,
    textAlign: "center",
  },
  message: {
    color: colors.textSecondary,
    fontSize: 15,
    marginBottom: 32,
    textAlign: "center",
  },
  actions: {
    width: "100%",
    maxWidth: 300,
    gap: 12,
  },
}));
