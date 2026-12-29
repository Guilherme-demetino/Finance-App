import { useEffect, useState, type ReactNode } from "react";
import { View } from "react-native";

import { useBudgetActions } from "../../context/BudgetContext";
import { useToday } from "../../context/PeriodContext";
import { useTransactionForm } from "../../context/TransactionFormContext";
import { DEFAULT_ACCOUNT_NAME } from "../../database/accounts";
import { useAccounts } from "../../hooks/useAccounts";
import { useBackToClose } from "../../hooks/useBackToClose";
import { useCategoryOptions } from "../../hooks/useCategoryOptions";
import { useCategoryUsage } from "../../hooks/useCategoryUsage";
import { useInlineEntityManager } from "../../hooks/useInlineEntityManager";
import { useReceiptScan } from "../../hooks/useReceiptScan";
import { useStableCallback } from "../../hooks/useStableCallback";
import { useTitleSuggestions } from "../../hooks/useTitleSuggestions";
import { makeStyles, Text, useTheme } from "../../theme";
import type { CategoryRow, TransactionType } from "../../types";
import { categoryNames, customCategory, topCategories } from "../../utils/categoryChoices";
import { parseCurrencyInput } from "../../utils/currency";
import { formatDateToString, parseDateString } from "../../utils/dates";
import { shortDay } from "../../utils/history/historyGroups";
import { repeatLabel, saveLabel } from "../../utils/repeatLabel";
import { AppButton } from "../common/AppButton";
import { ConfirmModal } from "../common/ConfirmModal";
import { MoneyText } from "../common/MoneyText";
import { AccountModal } from "../forms/AccountModal";
import { AmountKeypad } from "../forms/AmountKeypad";
import { CalendarPicker } from "../forms/CalendarPicker";
import { CategoryModal } from "../forms/CategoryModal";
import { TypeTabs } from "../forms/ChoiceTabs";
import { FormField } from "../forms/FormField";
import { Pill } from "../forms/Pill";
import { TopFormSheet } from "../forms/TopFormSheet";
import { RepeatPanel } from "./RepeatPanel";
import { ReceiptScanButtons, SeriesScopeField, TitleSuggestions } from "./TransactionFormParts";

/** O que ocupa a parte de baixo: o teclado de valor ou, no lugar dele, a escolha que a pessoa abriu. */
type Panel = "amount" | "title" | "category" | "account" | "repeat" | "scope" | "receipt";

/**
 * O formulário de transação: lança em três toques (valor, categoria e Salvar), edita e lê recibo. Montado só enquanto
 * está aberto, então sempre começa pelo teclado. Descrição, conta, parcelas e repetição ficam em fichas, e cada escolha
 * ocupa o lugar do teclado.
 */
export function TransactionForm({ onClose }: { onClose: () => void }) {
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

  const isEditing = !!form.editingTransactionId;
  const { handleDeleteCategory } = useBudgetActions();
  const [panel, setPanel] = useState<Panel>(form.scanOnOpen ? "receipt" : "amount");
  // Valor que já veio pronto: o primeiro algarismo digitado começa outro.
  const [isAmountPrefilled, setIsAmountPrefilled] = useState(isEditing);
  const [isDateOpen, setIsDateOpen] = useState(false);
  const { options: accounts, remove: removeAccount, refresh: refreshAccounts } = useAccounts();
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
    enabled: !isEditing,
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

  const categoryManager = useInlineEntityManager<CategoryRow>({
    selectedValue: category,
    setSelectedValue: form.setTransactionCategory,
    fallbackValue: "",
    valueOf: (row) => String(row.name).trim(),
    remove: async (row) => {
      await handleDeleteCategory(row.id);
      await refreshCategories();
    },
  });
  const accountManager = useInlineEntityManager<{ id: number; name: string }>({
    selectedValue: account,
    setSelectedValue: form.setTransactionAccount,
    fallbackValue: DEFAULT_ACCOUNT_NAME,
    valueOf: (row) => row.name,
    remove: (row) => removeAccount(row.id),
  });

  const receipt = useReceiptScan({
    setTransactionType: form.setTransactionType,
    setTransactionTitle: form.setTransactionTitle,
    setTransactionAmount: form.setTransactionAmount,
    setTransactionDate: form.setTransactionDate,
    setTransactionCategory: form.setTransactionCategory,
    onRead: () => {
      setIsAmountPrefilled(true);
      showAmount();
    },
  });
  // Atalho "Recibo" do Início: a câmera abre junto com o formulário (cancelar deixa ele aberto, com a galeria à mão).
  const startScan = useStableCallback(() => {
    form.clearScanOnOpen();
    void receipt.scanFromCamera();
  });
  const { scanOnOpen } = form;
  useEffect(() => {
    if (scanOnOpen) startScan();
  }, [scanOnOpen, startScan]);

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
  const repeat = repeatLabel(form, value);
  const hint =
    value <= 0
      ? "Digite o valor"
      : !category
        ? "Escolha a categoria"
        : `${isEditing ? "Editando" : "Vai aparecer como"} “${trimmedTitle || category}”`;
  const savedLabel = !isEditing
    ? saveLabel(form, value)
    : form.isEditingSeries && form.applyToFollowing
      ? "Salvar esta e as próximas"
      : "Salvar alterações";
  const today = parseDateString(`${currentDay}/${currentMonthNum}/${currentYearStr}`);

  const footer =
    panel === "amount" ? (
      <View style={styles.footer}>
        <AmountKeypad
          value={amount}
          startsOver={isAmountPrefilled}
          onChange={(next) => {
            setIsAmountPrefilled(false);
            form.setTransactionAmount(next);
          }}
        />
        <AppButton
          label={isReady ? savedLabel : "Salvar"}
          variant={isReady ? "primary" : "secondary"}
          disabled={!isReady}
          onPress={form.handleSaveTransaction}
          style={isReady ? styles.save : undefined}
        />
      </View>
    ) : null;

  return (
    <>
      <TopFormSheet
        visible
        onClose={onClose}
        title={isEditing ? "Editar transação" : "Nova transação"}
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
              {isEditing ? null : (
                <Pill
                  label={repeat ?? "Repetir"}
                  icon="repeat-outline"
                  highlighted={repeat !== null}
                  accessibilityLabel={repeat ? `Repetição: ${repeat}` : "Parcelar ou repetir"}
                  onPress={() => setPanel("repeat")}
                />
              )}
              {form.isEditingSeries ? (
                <Pill
                  label={form.applyToFollowing ? "Esta e as próximas" : "Só esta"}
                  icon="repeat-outline"
                  highlighted={form.applyToFollowing}
                  accessibilityLabel={`Aplicar a mudança em: ${form.applyToFollowing ? "esta e as próximas" : "só esta"}`}
                  onPress={() => setPanel("scope")}
                />
              ) : null}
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
            {names.map((name) => {
              const custom = customCategory(type, name, categories);
              return (
                <Pill
                  key={name}
                  label={name}
                  selected={name === category}
                  onPress={() => pickCategory(name)}
                  onDelete={custom ? () => categoryManager.requestDelete(custom) : undefined}
                />
              );
            })}
            <Pill label="Nova" icon="add" accessibilityLabel="Nova categoria" onPress={categoryManager.openCreateModal} />
          </Choices>
        ) : null}

        {panel === "account" ? (
          <Choices label="Conta" onBack={showAmount}>
            {accounts.map(({ id, name }) => (
              <Pill
                key={name}
                label={name}
                selected={name === account}
                onPress={() => pickAccount(name)}
                onDelete={id === null ? undefined : () => accountManager.requestDelete({ id, name })}
              />
            ))}
            <Pill label="Nova" icon="add" accessibilityLabel="Nova conta" onPress={accountManager.openCreateModal} />
          </Choices>
        ) : null}

        {panel === "repeat" ? <RepeatPanel onDone={showAmount} /> : null}

        {panel === "scope" ? (
          <>
            <SeriesScopeField applyToFollowing={form.applyToFollowing} setApplyToFollowing={form.setApplyToFollowing} />
            <AppButton label="Pronto" onPress={showAmount} />
          </>
        ) : null}

        {panel === "receipt" ? (
          <>
            <ReceiptScanButtons
              isScanning={receipt.isScanning}
              error={receipt.scanError}
              onCamera={receipt.scanFromCamera}
              onLibrary={receipt.scanFromLibrary}
            />
            <AppButton label="Preencher sem recibo" variant="ghost" size="sm" onPress={showAmount} />
          </>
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
        visible={categoryManager.isCreateModalVisible}
        onClose={categoryManager.closeCreateModal}
        transactionType={type}
        onSave={(name, createdType) => {
          categoryManager.closeCreateModal();
          form.setTransactionType(createdType);
          pickCategory(String(name).trim());
          void refreshCategories();
        }}
      />
      <AccountModal
        visible={accountManager.isCreateModalVisible}
        onClose={accountManager.closeCreateModal}
        onSave={(name) => {
          accountManager.closeCreateModal();
          pickAccount(name);
          void refreshAccounts();
        }}
      />
      <ConfirmModal
        visible={!!categoryManager.itemToDelete}
        title="Excluir categoria"
        message={
          categoryManager.itemToDelete
            ? `Excluir a categoria "${String(categoryManager.itemToDelete.name).trim()}"? As transações e metas já registradas com ela continuam existindo, só deixam de aparecer atreladas a essa categoria.`
            : ""
        }
        confirmLabel="Excluir"
        destructive
        onCancel={categoryManager.cancelDelete}
        onConfirm={categoryManager.confirmDelete}
      />
      <ConfirmModal
        visible={!!accountManager.itemToDelete}
        title="Excluir conta"
        message={
          accountManager.itemToDelete
            ? `Excluir a conta "${accountManager.itemToDelete.name}"? As transações já registradas nela continuam existindo, só deixam de aparecer atreladas a essa conta.`
            : ""
        }
        confirmLabel="Excluir"
        destructive
        onCancel={accountManager.cancelDelete}
        onConfirm={accountManager.confirmDelete}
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

const useStyles = makeStyles(({ colors }) => ({
  // Os botões de tipo já trazem espaço embaixo; no cabeçalho ele sobra.
  tabs: { flex: 1, marginRight: 12, marginBottom: -20 },
  amount: { alignItems: "center", gap: 2, marginBottom: 14 },
  hint: { color: colors.textMuted, fontSize: 13 },
  label: { color: colors.textMuted, fontSize: 13, marginBottom: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  categories: { minHeight: 84, alignContent: "flex-start", marginBottom: 12 },
  choices: { marginBottom: 12 },
  footer: { gap: 10 },
  save: { backgroundColor: colors.income, borderColor: colors.income },
}));
