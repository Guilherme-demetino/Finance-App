import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { makeStyles, Text, useTheme } from "../../theme";
import { formatShortCurrency, parseCurrencyInput, toCurrencyInput } from "../../utils/currency";
import { AppButton } from "../common/AppButton";
import { MoneyText } from "../common/MoneyText";
import { AmountKeypad } from "./AmountKeypad";
import { TopFormSheet } from "./TopFormSheet";

interface AmountSheetProps {
  title: string;
  /** Entra no lugar do título (ex.: Guardar | Retirar). */
  header?: ReactNode;
  /** Valor que já existe: aparece pronto, e o primeiro algarismo digitado começa outro. */
  initial?: number | null;
  /** A linha embaixo do valor. */
  hint: (value: number) => string;
  /** Verbo do botão: "Salvar" vira "Salvar R$ 500". */
  action: string;
  actionLabel: string;
  /** Presente = o valor não pode ser salvo, e o texto diz por quê no lugar da dica. */
  problem?: (value: number) => string | null;
  /** Tirar em vez de pôr: o botão fica na cor de despesa. */
  isWithdrawal?: boolean;
  onSave: (value: number) => void;
  onClose: () => void;
  /** Fichas entre o valor e o teclado; `setValue` troca o valor (ex.: usar a média). */
  children?: (setValue: (value: number) => void) => ReactNode;
}

/** Digitar um valor só, igual ao lançamento: valor grande, teclado próprio e Salvar sempre à vista. Montado só enquanto aberto. */
export function AmountSheet({
  title,
  header,
  initial = null,
  hint,
  action,
  actionLabel,
  problem,
  isWithdrawal = false,
  onSave,
  onClose,
  children,
}: AmountSheetProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [text, setText] = useState(initial ? toCurrencyInput(initial) : "");
  const [startsOver, setStartsOver] = useState(!!initial);

  const value = parseCurrencyInput(text) ?? 0;
  const issue = value > 0 ? (problem?.(value) ?? null) : null;
  const isReady = value > 0 && !issue;
  const color = isWithdrawal ? colors.expense : colors.income;

  return (
    <TopFormSheet
      visible
      onClose={onClose}
      title={title}
      header={header}
      footer={
        <View style={styles.footer}>
          <AmountKeypad
            value={text}
            startsOver={startsOver}
            onChange={(next) => {
              setStartsOver(false);
              setText(next);
            }}
          />
          <AppButton
            label={isReady ? `${action} ${formatShortCurrency(value)}` : action}
            accessibilityLabel={actionLabel}
            variant={isReady ? "primary" : "secondary"}
            disabled={!isReady}
            onPress={() => onSave(value)}
            style={isReady ? { backgroundColor: color, borderColor: color } : undefined}
          />
        </View>
      }
    >
      <View style={styles.amount}>
        <MoneyText value={value} fontSize={40} style={{ color: value > 0 ? colors.textPrimary : colors.textMuted, fontWeight: "700" }} />
        <Text style={[styles.hint, issue ? { color: colors.expense } : null]}>{issue ?? hint(value)}</Text>
      </View>
      {children?.((next) => {
        setStartsOver(true);
        setText(toCurrencyInput(next));
      })}
    </TopFormSheet>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  amount: { alignItems: "center", gap: 2, marginBottom: 14 },
  hint: { color: colors.textMuted, fontSize: 13, textAlign: "center" },
  footer: { gap: 10 },
}));
