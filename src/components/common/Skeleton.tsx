import { useEffect, useState, type ReactNode } from "react";
import { Animated, View, type DimensionValue, type StyleProp, type ViewStyle } from "react-native";

import { useReduceMotion } from "../../hooks/useReduceMotion";
import { makeStyles } from "../../theme";

/** Opacidade mínima do pulso: o bloco "respira" sem sumir. */
export const SKELETON_MIN_OPACITY = 0.45;
const PULSE_MS = 700;

interface SkeletonProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Moldura de um carregamento: os blocos cinza dentro pulsam juntos (uma animação só por grupo,
 * com o Animated do RN, não o Reanimated). Com "Remover animações" ligado, ficam parados.
 * Para leitores de tela é um único "Carregando", não uma pilha de blocos sem texto.
 */
export function Skeleton({ children, style }: SkeletonProps) {
  const [opacity] = useState(() => new Animated.Value(1));
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: SKELETON_MIN_OPACITY, duration: PULSE_MS, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: PULSE_MS, useNativeDriver: true }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacity, reduceMotion]);

  return (
    <Animated.View
      style={[style, { opacity }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Carregando"
      accessibilityState={{ busy: true }}
    >
      {children}
    </Animated.View>
  );
}

interface SkeletonBlockProps {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/** Um bloco cinza no formato de um texto, ícone ou valor que ainda vai aparecer. */
export function SkeletonBlock({ width = "100%", height = 12, radius = 6, style }: SkeletonBlockProps) {
  const styles = useStyles();
  return <View style={[styles.block, { width, height, borderRadius: radius }, style]} />;
}

/** Larguras do nome em cada linha: variar evita a cara de "tabela vazia". */
const ROW_WIDTHS: DimensionValue[] = ["62%", "48%", "70%", "55%", "40%", "66%"];

/** Linhas no formato das listas do app: ícone em quadrado arredondado, nome e valor à direita. */
export function SkeletonRows({ count = 4, withHeader = false }: { count?: number; withHeader?: boolean }) {
  const styles = useStyles();
  return (
    <Skeleton>
      {withHeader ? <SkeletonBlock width={110} height={12} style={styles.header} /> : null}
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={[styles.row, index > 0 && styles.rowDivider]}>
          <SkeletonBlock width={40} height={40} radius={12} />
          <View style={styles.rowText}>
            <SkeletonBlock width={ROW_WIDTHS[index % ROW_WIDTHS.length]} height={12} />
            <SkeletonBlock width="30%" height={10} />
          </View>
          <SkeletonBlock width={64} height={12} />
        </View>
      ))}
    </Skeleton>
  );
}

/** Um cartão inteiro carregando: título e algumas linhas, com o fundo e o contorno dos cartões. */
export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  const styles = useStyles();
  return (
    <Skeleton style={styles.card}>
      <SkeletonBlock width="45%" height={14} style={styles.cardTitle} />
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={styles.cardLine}>
          <SkeletonBlock width={ROW_WIDTHS[index % ROW_WIDTHS.length]} height={12} />
          <SkeletonBlock width={56} height={12} />
        </View>
      ))}
    </Skeleton>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  block: { backgroundColor: colors.surfaceAlt },
  header: { marginTop: 4, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  rowText: { flex: 1, gap: 6 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    gap: 12,
  },
  cardTitle: { marginBottom: 4 },
  cardLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
}));
