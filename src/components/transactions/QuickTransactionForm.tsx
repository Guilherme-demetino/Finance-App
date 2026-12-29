import { Ionicons } from "@expo/vector-icons";
import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { useToday } from "../../context/PeriodContext";
import { useTransactionForm } from "../../context/TransactionFormContext";
import { useAccounts } from "../../hooks/useAccounts";
import { useBackToClose } from "../../hooks/useBackToClose";
import { useCategoryOptions } from "../../hooks/useCategoryOptions";
import { useCategoryUsage } from "../../hooks/useCategoryUsage";
import { useTitleSuggestions } from "../../hooks/useTitleSuggestions";
import { makeStyles, Text, useTheme } from "../../theme";
import type { TransactionType } from "../../types";
import { categoryNames, topCategories } from "../../utils/categoryChoices";
import { formatCurrency, parseCurrencyInput } from "../../utils/currency";
import { formatDateToString, parseDateString } from "../../utils/dates";
import { shortDay } from "../../utils/history/historyGroups";
import { AppButton } from "../common/AppButton";
import { MoneyText } from "../common/MoneyText";
import { ScalePressable } from "../common/ScalePressable";
import { AccountModal } from "../forms/AccountModal";
import { AmountKeypad } from "../forms/AmountKeypad";
import { CalendarPicker } from "../forms/CalendarPicker";
import { CategoryModal } from "../forms/CategoryModal";
import { TypeTabs } from "../forms/ChoiceTabs";
import { FormField } from "../forms/FormField";
import { TopFormSheet } from "../forms/TopFormSheet";
import { TitleSuggestions } from "./TransactionFormParts";

/** O que ocupa a parte de baixo: o teclado de valor ou, no lugar dele, a escolha que a pessoa abriu. */
type Panel = "amount" | "title" | "category" | "account";

/**
 * Lançamento em três toques: valor, categoria e Salvar. Montado só enquanto está aberto, então sempre começa pelo
 * teclado. Parcelar, repetir e o resto ficam em "Mais opções", que abre o formulário completo com o que já foi digitado.
 */
export function QuickTransactionForm({ onClose }: { onClose: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { currentDay, currentMonthNum, currentYearStr } = useToday();
  const form = useTransactionForm();
  const {
    transactionType: type,
    transactionTitle: title,
    transactionAmount: amount,
    transactionDate: date,
    transactionCategory: category,
    transactionAccount: account,
    transactionPaid: paid,
  } = form;

  const [panel, setPanel] = useState<Panel>("amount");
  const [isDateOpen, setIsDateOpen] = useState(false);
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const { options: accounts, refresh: refreshAccounts } = useAccounts();
  const { categories, isLoading, refresh: refreshCategories } = useCategoryOptions(true);
  const usage = useCategoryUsage();

  const showAmount = () => setPanel("amount");
  // Registrado depois do voltar do cartão, então vem antes: com um painel aberto, o voltar só fecha o painel.
  useBackToClose(panel !== "amount", showAmount);

  const categoriesOf = (wanted: TransactionType) => categoryNames(wanted, categories);
  const selectType = (next: TransactionType) => {
    form.setTransactionType(next);
    // A categoria só continua se existir também no outro tipo (ex.: Pix).
    if (!categoriesOf(next).includes(category)) form.setTransactionCategory("");
  };
  const { suggestions, applySuggestion } = useTitleSuggestions({
    enabled: true,
    title,
    type,
    category,
    account,
    categoriesOf,
    accountNames: accounts.map((option) => option.name),
    selectType,
    setTitle: form.setTransactionTitle,
    setCategory: form.setTransactionCategory,
    setAccount: form.setTransactionAccount,
  });

  const pickCategory = (name: string) => {
    form.setTransactionCategory(name);
    showAmount();
  };
  const pickAccount = (name: string) => {
    form.setTransactionAccount(name);
    showAmount();
  };

  const names = categoriesOf(type);
  const value = parseCurrencyInput(amount) ?? 0;
  const trimmedTitle = title.trim();
  const isReady = value > 0 && category !== "";
  const hint =
    value <= 0
      ? "Digite o valor"
      : !category
        ? "Escolha a categoria"
        : `Vai aparecer como “${trimmedTitle || category}”`;
  const today = parseDateString(`${currentDay}/${currentMonthNum}/${currentYearStr}`);

  const footer =
    panel === "amount" ? (
      <View style={styles.footer}>
        <AmountKeypad value={amount} onChange={form.setTransactionAmount} />
        <AppButton
          label={isReady ? `Salvar ${formatCurrency(value)}` : "Salvar"}
          variant={isReady ? "primary" : "secondary"}
          disabled={!isReady}
          onPress={form.handleSaveTransaction}
          style={isReady ? styles.save : undefined}
        />
        <AppButton label="Mais opções: parcelar, repetir" variant="ghost" size="sm" onPress={form.openFullForm} />
      </View>
    ) : null;

  return (
    <>
      <TopFormSheet
        visible
        onClose={onClose}
        title={type === "income" ? "Nova receita" : "Nova despesa"}
        header={
          <View style={styles.tabs}>
            <TypeTabs value={type} onSelect={selectType} />
          </View>
        }
        footer={footer}
      >
        <View style={styles.amount}>
          <MoneyText
            value={value}
            fontSize={40}
            style={{ color: value > 0 ? colors.textPrimary : colors.textMuted, fontWeight: "700" }}
          />
          <Text style={styles.hint} numberOfLines={1}>
            {hint}
          </Text>
        </View>

        {panel === "amount" ? (
          <>
            <Text style={styles.label}>Categoria</Text>
            {/* Espera as duas leituras: as fichas não trocam de lugar debaixo do dedo. */}
            <View style={[styles.wrap, styles.categories]}>
              {usage && !isLoading ? (
                <>
                  {topCategories(type, usage, names, category).map((name) => (
                    <Pill key={name} label={name} selected={name === category} onPress={() => pickCategory(name)} />
                  ))}
                  <Pill label="Outras…" accessibilityLabel="Outras categorias" onPress={() => setPanel("category")} />
                </>
              ) : null}
            </View>
            <View style={styles.wrap}>
              <Pill
                label={shortDay(date, today)}
                icon="calendar-outline"
                accessibilityLabel={`Data: ${date}`}
                onPress={() => setIsDateOpen(true)}
              />
              <Pill
                label={account}
                icon="wallet-outline"
                accessibilityLabel={`Conta: ${account}`}
                onPress={() => setPanel("account")}
              />
              <Pill
                label={type === "income" ? "Já recebi" : "Já paguei"}
                icon={paid ? "checkmark-circle" : "ellipse-outline"}
                iconColor={paid ? colors.income : colors.textMuted}
                checked={paid}
                onPress={() => form.setTransactionPaid(!paid)}
              />
              <Pill
                label={trimmedTitle || "+ descrição"}
                accessibilityLabel={trimmedTitle ? `Descrição: ${trimmedTitle}` : "Adicionar descrição"}
                onPress={() => setPanel("title")}
              />
            </View>
          </>
        ) : null}

        {panel === "title" ? (
          <>
            <FormField
              label="Descrição"
              value={title}
              onChangeText={form.setTransactionTitle}
              placeholder="Ex: Supermercado"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={showAmount}
            />
            <TitleSuggestions
              suggestions={suggestions}
              onPick={(item) => {
                applySuggestion(item);
                showAmount();
              }}
            />
            <AppButton label="Pronto" onPress={showAmount} />
          </>
        ) : null}

        {panel === "category" ? (
          <Choices label="Todas as categorias" onBack={showAmount}>
            {names.map((name) => (
              <Pill key={name} label={name} selected={name === category} onPress={() => pickCategory(name)} />
            ))}
            <Pill label="Nova" icon="add" accessibilityLabel="Nova categoria" onPress={() => setIsCreatingCategory(true)} />
          </Choices>
        ) : null}

        {panel === "account" ? (
          <Choices label="Conta" onBack={showAmount}>
            {accounts.map((option) => (
              <Pill
                key={option.name}
                label={option.name}
                selected={option.name === account}
                onPress={() => pickAccount(option.name)}
              />
            ))}
            <Pill label="Nova" icon="add" accessibilityLabel="Nova conta" onPress={() => setIsCreatingAccount(true)} />
          </Choices>
        ) : null}
      </TopFormSheet>

      <CalendarPicker
        visible={isDateOpen}
        value={parseDateString(date)}
        accentColor={type === "income" ? colors.income : colors.expense}
        onClose={() => setIsDateOpen(false)}
        onSelect={(picked) => {
          setIsDateOpen(false);
          form.setTransactionDate(formatDateToString(picked));
        }}
      />
      <CategoryModal
        visible={isCreatingCategory}
        onClose={() => setIsCreatingCategory(false)}
        transactionType={type}
        onSave={(name, createdType) => {
          setIsCreatingCategory(false);
          form.setTransactionType(createdType);
          pickCategory(String(name).trim());
          void refreshCategories();
        }}
      />
      <AccountModal
        visible={isCreatingAccount}
        onClose={() => setIsCreatingAccount(false)}
        onSave={(name) => {
          setIsCreatingAccount(false);
          pickAccount(name);
          void refreshAccounts();
        }}
      />
    </>
  );
}

/** Lista inteira (categorias ou contas) no lugar do teclado; escolher volta para ele. */
function Choices({ label, onBack, children }: { label: string; onBack: () => void; children: ReactNode }) {
  const styles = useStyles();
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.wrap, styles.choices]}>{children}</View>
      <AppButton label="Voltar ao valor" variant="ghost" size="sm" onPress={onBack} />
    </>
  );
}

interface PillProps {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  selected?: boolean;
  /** Presente = a ficha liga e desliga. */
  checked?: boolean;
  accessibilityLabel?: string;
}

function Pill({ label, onPress, icon, iconColor, selected = false, checked, accessibilityLabel }: PillProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <ScalePressable
      style={[styles.pill, selected && styles.pillSelected]}
      onPress={onPress}
      hitSlop={4}
      accessibilityRole={checked === undefined ? "button" : "checkbox"}
      accessibilityState={checked === undefined ? { selected } : { checked }}
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {icon ? <Ionicons name={icon} size={15} color={iconColor ?? colors.textMuted} /> : null}
      <Text style={[styles.pillText, selected && styles.pillTextSelected]} numberOfLines={1}>
        {label}
      </Text>
    </ScalePressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  // Os botões de tipo já trazem espaço embaixo; no cabeçalho ele sobra.
  tabs: { flex: 1, marginRight: 12, marginBottom: -20 },
  amount: { alignItems: "center", gap: 2, marginBottom: 14 },
  hint: { color: colors.textMuted, fontSize: 13 },
  label: { color: colors.textMuted, fontSize: 13, marginBottom: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  categories: { minHeight: 84, alignContent: "flex-start", marginBottom: 12 },
  choices: { marginBottom: 12 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 38,
    maxWidth: "100%",
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillSelected: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  pillText: { color: colors.textPrimary, fontSize: 13, fontWeight: "600", flexShrink: 1 },
  pillTextSelected: { color: colors.background },
  footer: { gap: 10 },
  save: { backgroundColor: colors.income, borderColor: colors.income },
}));
