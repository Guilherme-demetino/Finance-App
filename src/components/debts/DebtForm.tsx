import { useState } from "react";
import { View } from "react-native";

import { useBackToClose } from "../../hooks/useBackToClose";
import { makeStyles, Text, useTheme } from "../../theme";
import type { DebtRow, DebtType } from "../../types";
import { formatShortCurrency, parseCurrencyInput, toCurrencyInput } from "../../utils/currency";
import { addMonthsToDateString, formatDateToString, parseDateString } from "../../utils/dates";
import { installmentsLabel } from "../../utils/debts";
import { AppButton } from "../common/AppButton";
import { MoneyText } from "../common/MoneyText";
import { AmountKeypad } from "../forms/AmountKeypad";
import { CalendarPicker } from "../forms/CalendarPicker";
import { ChoiceTabs } from "../forms/ChoiceTabs";
import { FormField } from "../forms/FormField";
import { Pill } from "../forms/Pill";
import { TopFormSheet } from "../forms/TopFormSheet";
import { InstallmentsPanel } from "./InstallmentsPanel";

export interface DebtFormData {
  person: string;
  amount: number;
  type: DebtType;
  description: string | null;
  dueDate: string | null;
  /** Parcelas mensais a partir de `dueDate`; null = de uma vez. */
  installments: number | null;
  /** Já recebido/pago em partes (0 numa dívida nova). */
  paidAmount: number;
}

interface DebtFormProps {
  /** Dívida a corrigir; sem ela, o formulário cria uma nova. */
  debt?: DebtRow | null;
  /** Pessoas de outras dívidas, para escolher com um toque. */
  people?: string[];
  onClose: () => void;
  onSave: (data: DebtFormData) => void;
}

type Amount = "total" | "paid";
/** O que está aberto no lugar do teclado. */
type Panel = "person" | "description" | "installments";

/**
 * Criar ou corrigir uma dívida, no formato do lançamento: valor grande, fichas e teclado próprio. Montado só enquanto
 * está aberto, então sempre começa pelo valor.
 */
export function DebtForm({ debt = null, people = [], onClose, onSave }: DebtFormProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const isEditing = debt !== null;
  const hasPayments = (debt?.paid_amount ?? 0) > 0;

  const [type, setType] = useState<DebtType>(debt?.type ?? "lent");
  const [person, setPerson] = useState(debt?.person ?? "");
  const [description, setDescription] = useState(debt?.description ?? "");
  const [dueDate, setDueDate] = useState(debt?.due_date ?? "");
  const [texts, setTexts] = useState<Record<Amount, string>>({
    total: debt ? toCurrencyInput(debt.amount) : "",
    paid: debt?.paid_amount ? toCurrencyInput(debt.paid_amount) : "",
  });
  const [editing, setEditing] = useState<Amount>("total");
  // Valor que já veio pronto: o primeiro algarismo digitado começa outro.
  const [startsOver, setStartsOver] = useState(true);
  const [installments, setInstallments] = useState<number | null>(debt?.installments ?? null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [isDateOpen, setIsDateOpen] = useState(false);

  const closePanel = () => setPanel(null);
  // Registrado depois do voltar do cartão, então vem antes: com um painel aberto, o voltar só volta ao valor.
  useBackToClose(panel !== null, closePanel);

  const isLent = type === "lent";
  const total = parseCurrencyInput(texts.total) ?? 0;
  const paid = parseCurrencyInput(texts.paid) ?? 0;
  const value = editing === "total" ? total : paid;
  const name = person.trim();
  const note = description.trim();
  const paidWord = isLent ? "recebido" : "pago";
  const isPaidTooHigh = total > 0 && paid >= total;
  const isReady = name !== "" && total > 0 && !isPaidTooHigh;
  const hint = isPaidTooHigh
    ? `O total precisa ser maior que o já ${paidWord}`
    : total <= 0
      ? "Digite o valor"
      : !name
        ? isLent
          ? "Escolha quem te deve"
          : "Escolha a quem você deve"
        : editing === "paid"
          ? `Só corrige o já ${paidWord}: não mexe no saldo`
          : isLent
            ? `${name} te deve`
            : `Você deve a ${name}`;

  const editAmount = (next: Amount) => {
    setEditing(next);
    setStartsOver(true);
  };
  const pickInstallments = (count: number | null) => {
    setInstallments(count);
    // Parcela precisa de um dia: sem um escolhido, a primeira cai daqui a um mês.
    if (count && !dueDate) setDueDate(addMonthsToDateString(formatDateToString(new Date()), 1));
  };
  const names = name && !people.includes(name) ? [name, ...people] : people;

  return (
    <>
      <TopFormSheet
        visible
        onClose={onClose}
        title={isEditing ? "Editar dívida" : "Nova dívida"}
        // Com pagamentos já lançados no saldo, trocar o sentido deixaria os lançamentos errados.
        header={
          hasPayments ? undefined : (
            <View style={styles.tabs}>
              <ChoiceTabs
                value={type}
                onSelect={setType}
                options={[
                  { key: "lent", label: "A receber", color: colors.income },
                  { key: "borrowed", label: "A pagar", color: colors.expense },
                ]}
              />
            </View>
          )
        }
        footer={
          panel ? null : (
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
                label={isEditing ? "Salvar alterações" : isReady ? `Salvar ${installments ? installmentsLabel(total, installments) : formatShortCurrency(total)}` : "Salvar"}
                variant={isReady ? "primary" : "secondary"}
                disabled={!isReady}
                onPress={() =>
                  onSave({
                    person: name,
                    amount: total,
                    type,
                    description: note || null,
                    dueDate: dueDate || null,
                    installments,
                    paidAmount: paid,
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
          <Text style={[styles.hint, isPaidTooHigh && { color: colors.expense }]}>{hint}</Text>
        </View>

        {panel === "person" ? (
          <>
            <FormField
              label={isLent ? "Quem te deve?" : "A quem você deve?"}
              value={person}
              onChangeText={setPerson}
              placeholder="Ex: João"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={closePanel}
            />
            <AppButton label="Pronto" onPress={closePanel} />
          </>
        ) : null}

        {panel === "description" ? (
          <>
            <FormField
              label="Do que é? (opcional)"
              value={description}
              onChangeText={setDescription}
              placeholder="Ex: Almoço de sexta"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={closePanel}
            />
            <AppButton label="Pronto" onPress={closePanel} />
          </>
        ) : null}

        {panel === "installments" ? (
          <InstallmentsPanel
            total={total}
            count={installments}
            firstDate={dueDate}
            onChange={pickInstallments}
            onPickDate={() => setIsDateOpen(true)}
            onDone={closePanel}
          />
        ) : null}

        {panel ? null : (
          <>
            {hasPayments ? (
              <View style={[styles.wrap, styles.amounts]}>
                <Pill label={`Total ${formatShortCurrency(total)}`} selected={editing === "total"} onPress={() => editAmount("total")} />
                <Pill
                  label={`Já ${paidWord} ${formatShortCurrency(paid)}`}
                  selected={editing === "paid"}
                  onPress={() => editAmount("paid")}
                />
              </View>
            ) : null}
            {isEditing ? null : (
              <>
                <Text style={styles.label}>{isLent ? "Quem te deve?" : "A quem você deve?"}</Text>
                <View style={[styles.wrap, styles.people]}>
                  {names.map((option) => (
                    <Pill key={option} label={option} selected={option === name} onPress={() => setPerson(option)} />
                  ))}
                  <Pill
                    label={names.length > 0 ? "Outra pessoa…" : "Escrever o nome"}
                    icon={names.length > 0 ? undefined : "person-add-outline"}
                    onPress={() => {
                      if (people.includes(name)) setPerson("");
                      setPanel("person");
                    }}
                  />
                </View>
              </>
            )}
            <View style={styles.wrap}>
              {/* Ao editar a pessoa já existe: uma ficha só. */}
              {isEditing ? (
                <Pill
                  label={name || "+ nome"}
                  icon="person-outline"
                  accessibilityLabel={name ? `Pessoa: ${name}` : "Escrever o nome"}
                  onPress={() => setPanel("person")}
                />
              ) : null}
              <Pill
                label={dueDate ? `${installments ? "1ª em" : "Até"} ${dueDate}` : "Sem data"}
                icon="calendar-outline"
                accessibilityLabel={dueDate ? `Vencimento: ${dueDate}` : "Escolher vencimento"}
                onPress={() => setIsDateOpen(true)}
              />
              {dueDate && !installments ? <Pill label="Tirar data" icon="close" onPress={() => setDueDate("")} /> : null}
              <Pill
                label={installments ? installmentsLabel(total, installments) : "Parcelar"}
                icon="repeat-outline"
                highlighted={installments !== null}
                accessibilityLabel={installments ? `Parcelas: ${installmentsLabel(total, installments)}` : "Parcelar"}
                onPress={() => setPanel("installments")}
              />
              <Pill
                label={note || "+ observação"}
                accessibilityLabel={note ? `Observação: ${note}` : "Adicionar observação"}
                onPress={() => setPanel("description")}
              />
            </View>
          </>
        )}
      </TopFormSheet>

      <CalendarPicker
        visible={isDateOpen}
        value={parseDateString(dueDate)}
        accentColor={isLent ? colors.income : colors.expense}
        onClose={() => setIsDateOpen(false)}
        onSelect={(date) => {
          setIsDateOpen(false);
          setDueDate(formatDateToString(date));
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
  people: { marginBottom: 12 },
  footer: { gap: 10 },
  save: { backgroundColor: colors.income, borderColor: colors.income },
}));
