import { Ionicons } from "@expo/vector-icons";
import { Children, Fragment, isValidElement, type ComponentProps, type ReactNode } from "react";
import { Switch, TouchableOpacity, View, type StyleProp, type ViewStyle } from "react-native";

import { Text, makeStyles, useTheme } from "../../theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

interface SettingsSectionProps {
  /** Rótulo curto acima do cartão ("Tema", "Suas contas"). */
  title?: string;
  /** Explicação curta abaixo do cartão. */
  footer?: ReactNode;
  children: ReactNode;
  /** "inset": dentro de um pop-up (fundo um tom acima, sem contorno próprio). */
  variant?: "card" | "inset";
  style?: StyleProp<ViewStyle>;
}

/** Um grupo de opções num cartão só, com divisória fina entre elas. */
export function SettingsSection({ title, footer, children, variant = "card", style }: SettingsSectionProps) {
  const styles = useStyles();
  const items = Children.toArray(children).filter(isValidElement);

  return (
    <View style={[styles.section, style]}>
      {title ? (
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      <View style={variant === "card" ? styles.group : styles.groupInset}>
        {items.map((item, index) => (
          <Fragment key={item.key ?? index}>
            {index > 0 ? <View style={styles.divider} /> : null}
            {item}
          </Fragment>
        ))}
      </View>
      {typeof footer === "string" ? <Text style={styles.footer}>{footer}</Text> : footer}
    </View>
  );
}

/** Texto de rodapé de uma seção, para quando o rodapé tem mais de um parágrafo. */
export function SettingsFooter({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <Text style={styles.footer}>{children}</Text>;
}

/** Conteúdo livre dentro de um grupo (fichas, pré-visualização), com o mesmo recuo das linhas. */
export function SettingsBlock({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <View style={[styles.block, style]}>{children}</View>;
}

interface SettingsRowProps {
  title: string;
  subtitle?: string;
  /** Valor à direita ("Ligado", "1.3.0"). */
  value?: string;
  /** Ícone num quadrado arredondado à esquerda. */
  icon?: IconName;
  /** No lugar do ícone (ex.: a bolinha da cor da conta). */
  leading?: ReactNode;
  /** Controle à direita (interruptor, botão de apagar). */
  right?: ReactNode;
  onPress?: () => void;
  /** Opção de escolha única: mostra o ✓ quando escolhida e se anuncia como "rádio". */
  selected?: boolean;
  /** Seta à direita: a linha abre outra tela ou pop-up. */
  chevron?: boolean;
  tone?: "default" | "accent" | "danger";
  disabled?: boolean;
  accessibilityLabel?: string;
  selectableValue?: boolean;
}

/** Uma linha de configuração: ícone, nome, explicação e o que fica à direita. */
export function SettingsRow({
  title,
  subtitle,
  value,
  icon,
  leading,
  right,
  onPress,
  selected,
  chevron = false,
  tone = "default",
  disabled = false,
  accessibilityLabel,
  selectableValue = false,
}: SettingsRowProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const toneColor = tone === "accent" ? colors.accent : tone === "danger" ? colors.expense : colors.textPrimary;
  const isRadio = selected !== undefined;

  const content = (
    <>
      {leading ??
        (icon ? (
          <View style={styles.iconBox}>
            <Ionicons name={icon} size={18} color={tone === "default" ? colors.textSecondary : toneColor} />
          </View>
        ) : null)}
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: toneColor }]}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      {value !== undefined ? (
        <Text style={styles.rowValue} selectable={selectableValue}>
          {value}
        </Text>
      ) : null}
      {right}
      {isRadio ? (
        <View style={styles.check}>
          {selected ? <Ionicons name="checkmark" size={20} color={colors.accent} /> : null}
        </View>
      ) : null}
      {chevron ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
    </>
  );

  if (!onPress) {
    return (
      <View style={styles.row} accessible={!right} accessibilityLabel={accessibilityLabel}>
        {content}
      </View>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.row, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={isRadio ? "radio" : "button"}
      accessibilityState={isRadio ? { selected, disabled } : { disabled }}
      accessibilityLabel={accessibilityLabel}
    >
      {content}
    </TouchableOpacity>
  );
}

/** Interruptor em pílula com as cores do tema: trilho de destaque quando ligado, botão claro. */
export function SettingsSwitch(props: ComponentProps<typeof Switch>) {
  const { colors, isDark } = useTheme();
  return (
    <Switch
      trackColor={{ false: colors.borderSubtle, true: colors.accent }}
      thumbColor={isDark ? colors.textPrimary : colors.surface}
      ios_backgroundColor={colors.borderSubtle}
      {...props}
    />
  );
}

const useStyles = makeStyles(({ colors }) => ({
  section: { marginBottom: 24 },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
    marginLeft: 4,
  },
  group: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    overflow: "hidden",
  },
  groupInset: { backgroundColor: colors.surfaceAlt, borderRadius: 16, overflow: "hidden" },
  divider: { height: 1, backgroundColor: colors.border, marginLeft: 16 },
  footer: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 8, marginHorizontal: 4 },
  block: { padding: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 56 },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: "600" },
  rowSubtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  rowValue: { color: colors.textSecondary, fontSize: 14, textAlign: "right", flexShrink: 1, maxWidth: "55%" },
  check: { width: 20, alignItems: "center" },
  disabled: { opacity: 0.4 },
}));
