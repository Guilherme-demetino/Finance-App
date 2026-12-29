import type { ReactNode } from "react";
import { View } from "react-native";

import { Text, makeStyles } from "../../theme";

interface BudgetSectionProps {
  title: string;
  hint?: string;
  /** Ao lado do título: etiqueta, botão de criar. */
  right?: ReactNode;
  children: ReactNode;
}

/** Uma parte da tela Orçamento: o título fica fora do cartão, com a etiqueta e o botão na mesma linha. */
export function BudgetSection({ title, hint, right, children }: BudgetSectionProps) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {right}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {children}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  section: { gap: 10, marginTop: 16 },
  header: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10 },
  title: { flexGrow: 1, color: colors.textPrimary, fontSize: 18, fontWeight: "700" },
  hint: { color: colors.textMuted, fontSize: 12, marginTop: -6 },
}));
