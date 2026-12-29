import { useState } from "react";
import { View } from "react-native";

import { useBackToClose } from "../../hooks/useBackToClose";
import { makeStyles, Text, useTheme } from "../../theme";
import type { SavingsGoalRow } from "../../types";
import { formatShortCurrency, parseCurrencyInput, toCurrencyInput } from "../../utils/currency";
import { formatDateToString, parseDateString } from "../../utils/dates";
import { hasTarget } from "../../utils/savings/savings";
import { describeOutlook, expectedSavingsPercent, savingsOutlook } from "../../utils/savings/savingsOutlook";
import { AppButton } from "../common/AppButton";
import { MoneyText } from "../common/MoneyText";
import { AmountKeypad } from "../forms/AmountKeypad";
import { CalendarPicker } from "../forms/CalendarPicker";
import { ChoiceTabs } from "../forms/ChoiceTabs";
import { FormField } from "../forms/FormField";
import { Pill } from "../forms/Pill";
import { TopFormSheet } from "../forms/TopFormSheet";

/** Nomes prontos, para criar sem abrir o teclado do celular. */
const NAME_IDEAS = ["Viagem", "Casa", "Reserva", "Carro"];

interface SavingsGoalFormProps {
  /** Meta a editar: o formulário abre preenchido com ela. Sem meta, é o formulário de criar. */
  goal?: SavingsGoalRow | null;
  onClose: () => void;
  /** `targetAmount` 0 = sem meta: só vai guardando. */
  onSave: (data: { name: string; targetAmount: number; savedAmount: number; deadline: string | null }) => void;
  /** Só ao editar: pede para excluir (quem confirma é quem abriu o formulário). */
  onDelete?: () => void;
}

type Amount = "target" | "saved";

/**
 * Criar ou editar uma meta de economia, no formato do lançamento: valor grande, fichas e teclado próprio. "Sem meta" é
 * uma caixinha só para ir guardando, sem valor a bater nem prazo. Montado só enquanto está aberto.
 */
export function SavingsGoalForm({ goal = null, onClose, onSave, onDelete }: SavingsGoalFormProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const isEditing = goal !== null;
  const goalHasTarget = goal === null || hasTarget(goal);

  const [mode, setMode] = useState<"target" | "free">(goalHasTarget ? "target" : "free");
  const [name, setName] = useState(goal?.name ?? "");
  const [texts, setTexts] = useState<Record<Amount, string>>({
    target: goal && goalHasTarget ? toCurrencyInput(goal.target_amount) : "",
    saved: goal && goal.saved_amount > 0 ? toCurrencyInput(goal.saved_amount) : "",
  });
  const [deadline, setDeadline] = useState(goal?.deadline ?? "");
  const [picked, setPicked] = useState<Amount>("target");
  // Valor que já veio pronto: o primeiro algarismo digitado começa outro.
  const [startsOver, setStartsOver] = useState(true);
  const [isNaming, setIsNaming] = useState(false);
  const [isDateOpen, setIsDateOpen] = useState(false);

  const closeName = () => setIsNaming(false);
  // Registrado depois do voltar do cartão, então vem antes: digitando o nome, o voltar só volta ao valor.
  useBackToClose(isNaming, closeName);

  const isFree = mode === "free";
  const editing: Amount = isFree ? "saved" : picked;
  const target = parseCurrencyInput(texts.target) ?? 0;
  const saved = parseCurrencyInput(texts.saved) ?? 0;
  const value = editing === "target" ? target : saved;
  const trimmedName = name.trim();
  const isReady = trimmedName !== "" && (isFree || target > 0);

  const editAmount = (next: Amount) => {
    setPicked(next);
    setStartsOver(true);
  };
  const caption = editing === "target" ? "Quanto quer juntar" : isFree && !isEditing ? "Quanto já tem guardado (pode ser zero)" : "Quanto já está guardado";
  const missing = !isFree && target <= 0 ? "falta o valor da meta" : !trimmedName ? (isEditing ? "falta o nome" : "escolha para quê") : null;
  const names = trimmedName && !NAME_IDEAS.includes(trimmedName) ? [trimmedName, ...NAME_IDEAS] : NAME_IDEAS;

  const outlook = goal && !isFree ? describeOutlook(savingsOutlook(goal)) : null;
  const expected = goal && !isFree && goal.saved_amount < goal.target_amount ? expectedSavingsPercent(goal) : null;

  return (
    <>
      <TopFormSheet
        visible
        onClose={onClose}
        title={isEditing ? "Editar meta de economia" : "Nova meta de economia"}
        header={
          <View style={styles.tabs}>
            <ChoiceTabs
              value={mode}
              onSelect={(next) => {
                setMode(next);
                editAmount("target");
              }}
              options={[
                { key: "target", label: "Com meta", color: colors.accent },
                { key: "free", label: "Sem meta", color: colors.income },
              ]}
            />
          </View>
        }
        footer={
          isNaming ? null : (
            <View style={styles.footer}>
              <AmountKeypad
                value={texts[editing]}
                startsOver={startsOver}
                onChange={(next) => {
                  setStartsOver(false);
                  setTexts({ ...texts, [editing]: next });
                }}
              />
              <AppButton
                label={isEditing ? "Salvar alterações" : isFree ? "Criar caixinha" : "Criar meta"}
                variant={isReady ? "primary" : "secondary"}
                disabled={!isReady}
                onPress={() =>
                  onSave({
                    name: trimmedName,
                    targetAmount: isFree ? 0 : target,
                    savedAmount: saved,
                    deadline: isFree ? null : deadline || null,
                  })
                }
                style={isReady ? styles.save : undefined}
              />
            </View>
          )
        }
      >
        <View style={styles.amount}>
          <MoneyText value={value} fontSize={40} style={{ color: value > 0 ? colors.textPrimary : colors.textMuted, fontWeight: "700" }} />
          <Text style={styles.hint}>{missing ? `${caption} · ${missing}` : caption}</Text>
        </View>

        {isNaming ? (
          <>
            <FormField
              label="Para quê?"
              value={name}
              onChangeText={setName}
              accessibilityLabel="Nome da meta"
              placeholder="Ex: Caixinha do Nubank"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={closeName}
            />
            <AppButton label="Pronto" onPress={closeName} />
          </>
        ) : (
          <>
            {isFree ? null : (
              <View style={[styles.wrap, styles.amounts]}>
                <Pill
                  label={`Meta ${formatShortCurrency(target)}`}
                  selected={editing === "target"}
                  accessibilityLabel={`Valor da meta: ${formatShortCurrency(target)}`}
                  onPress={() => editAmount("target")}
                />
                <Pill
                  label={`Guardado ${formatShortCurrency(saved)}`}
                  selected={editing === "saved"}
                  accessibilityLabel={`Valor já guardado: ${formatShortCurrency(saved)}`}
                  onPress={() => editAmount("saved")}
                />
              </View>
            )}
            {isEditing ? null : (
              <>
                <Text style={styles.label}>Para quê?</Text>
                <View style={[styles.wrap, styles.names]}>
                  {names.map((idea) => (
                    <Pill key={idea} label={idea} selected={idea === trimmedName} onPress={() => setName(idea)} />
                  ))}
                  <Pill label="Outro…" accessibilityLabel="Escrever outro nome" onPress={() => setIsNaming(true)} />
                </View>
              </>
            )}
            <View style={styles.wrap}>
              {/* Ao editar o nome já existe: uma ficha só, para tudo caber sem rolar. */}
              {isEditing ? (
                <Pill
                  label={trimmedName || "+ nome"}
                  icon="create-outline"
                  accessibilityLabel={trimmedName ? `Nome: ${trimmedName}` : "Escrever o nome"}
                  onPress={() => setIsNaming(true)}
                />
              ) : null}
              {isFree ? null : (
                <Pill
                  label={deadline ? `Até ${deadline}` : "Sem prazo"}
                  icon="calendar-outline"
                  accessibilityLabel={deadline ? `Prazo: ${deadline}` : "Escolher prazo"}
                  onPress={() => setIsDateOpen(true)}
                />
              )}
              {!isFree && deadline ? (
                <Pill label="Tirar prazo" icon="close" accessibilityLabel="Remover prazo" onPress={() => setDeadline("")} />
              ) : null}
              {isEditing && onDelete ? (
                <Pill
                  label={goalHasTarget ? "Excluir meta" : "Excluir caixinha"}
                  icon="trash-outline"
                  iconColor={colors.expense}
                  onPress={onDelete}
                />
              ) : null}
            </View>
            {outlook ? (
              <Text
                style={[
                  styles.outlook,
                  outlook.tone === "good" && { color: colors.income },
                  outlook.tone === "bad" && { color: colors.expense },
                ]}
              >
                {outlook.text}
              </Text>
            ) : null}
            {expected !== null ? (
              <Text style={styles.mark}>
                {`A marca na barra é onde você deveria estar hoje para chegar no prazo (${Math.round(expected)}%).`}
              </Text>
            ) : null}
          </>
        )}
      </TopFormSheet>

      <CalendarPicker
        visible={isDateOpen}
        value={parseDateString(deadline)}
        accentColor={colors.accent}
        onClose={() => setIsDateOpen(false)}
        onSelect={(date) => {
          setIsDateOpen(false);
          setDeadline(formatDateToString(date));
        }}
      />
    </>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  // Os botões do topo já trazem espaço embaixo; no cabeçalho ele sobra.
  tabs: { flex: 1, marginRight: 12, marginBottom: -20 },
  amount: { alignItems: "center", gap: 2, marginBottom: 14 },
  hint: { color: colors.textMuted, fontSize: 13, textAlign: "center" },
  label: { color: colors.textMuted, fontSize: 13, marginBottom: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  amounts: { justifyContent: "center", marginBottom: 14 },
  names: { marginBottom: 12 },
  outlook: { color: colors.textSecondary, fontSize: 13, lineHeight: 18, marginTop: 12 },
  mark: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 6 },
  footer: { gap: 10 },
  save: { backgroundColor: colors.income, borderColor: colors.income },
}));
