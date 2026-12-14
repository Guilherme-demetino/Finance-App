import { View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";

import { Text, makeStyles, useTheme } from "../../theme";

export interface DonutSlice {
  value: number;
  color: string;
}

interface DonutChartProps {
  slices: DonutSlice[];
  /** Quanto vale a volta inteira; com zero, só o anel vazio aparece. */
  total: number;
  centerLabel: string;
  /** Texto grande do centro; null = "Sem dados" (em cinza). */
  centerValue: string | null;
  size?: number;
  strokeWidth?: number;
}

/** Gráfico de rosca em SVG: cada fatia ocupa a sua parte de `total`, com um texto no centro. */
export function DonutChart({ slices, total, centerLabel, centerValue, size = 120, strokeWidth = 14 }: DonutChartProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const center = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let currentOffset = 0;

  return (
    <View style={[styles.wrapper, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${center}, ${center}`}>
          <Circle cx={center} cy={center} r={radius} stroke={colors.surfaceAlt} strokeWidth={strokeWidth} fill="none" />
          {total > 0 &&
            slices.map((slice, index) => {
              const slicePercent = slice.value / total;
              const strokeDasharray = `${circumference * slicePercent} ${circumference}`;
              const strokeDashoffset = -currentOffset;
              currentOffset += circumference * slicePercent;
              return (
                <Circle
                  key={index}
                  cx={center}
                  cy={center}
                  r={radius}
                  stroke={slice.color}
                  strokeWidth={strokeWidth}
                  fill="none"
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="butt"
                />
              );
            })}
        </G>
      </Svg>

      <View style={styles.centerText}>
        <Text style={styles.label}>{centerLabel}</Text>
        <Text style={[styles.value, centerValue === null && styles.valueEmpty]}>{centerValue ?? "Sem dados"}</Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  wrapper: {
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
  },
  centerText: {
    position: "absolute",
    alignItems: "center",
  },
  label: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: "600",
  },
  value: {
    color: colors.income,
    fontSize: 14,
    fontWeight: "bold",
  },
  valueEmpty: {
    color: colors.textSecondary,
    fontSize: 11,
  },
}));
