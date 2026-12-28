import { Ionicons } from "@expo/vector-icons";
import { useEffect } from "react";
import { KeyboardAvoidingView, Platform, TouchableOpacity, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
} from "../../constants/categories";
import { DEFAULT_ACCOUNT_NAME } from "../../database/accounts";
import { useAccounts } from "../../hooks/useAccounts";
import { useBackToClose } from "../../hooks/useBackToClose";
import { useCategoryOptions } from "../../hooks/useCategoryOptions";
import { useInlineEntityManager } from "../../hooks/useInlineEntityManager";
import { useReceiptScan } from "../../hooks/useReceiptScan";
import { useStableCallback } from "../../hooks/useStableCallback";
import { useTitleHistory } from "../../hooks/useTitleHistory";
import type { CategoryRow } from "../../types";
import { suggestTitles, type TitleSuggestion } from "../../utils/titleSuggestions";
import { AccountModal } from "../forms/AccountModal";
import { CategoryModal } from "../forms/CategoryModal";
import { AppButton } from "../common/AppButton";
import { ConfirmModal } from "../common/ConfirmModal";
import { InstallmentRecurrenceFields } from "./InstallmentRecurrenceFields";
import { ChipPicker } from "../forms/ChipPicker";
import { PaidSwitch, ReceiptScanButtons, SeriesScopeField, TransactionMainFields } from "./TransactionFormParts";
import { Text, modalCard, modalScrim, useTheme } from "../../theme";
import { TypeTabs } from "../forms/ChoiceTabs";

interface TransactionModalProps {
  visible: boolean;
  onClose: () => void;
  transactionType: "income" | "expense";
  setTransactionType: (type: "income" | "expense") => void;
  transactionTitle: string;
  setTransactionTitle: (title: string) => void;
  transactionAmount: string;
  setTransactionAmount: (amount: string) => void;
  transactionDate: string;
  setTransactionDate: (date: string) => void;
  transactionCategory: string;
  setTransactionCategory: (category: string) => void;
  transactionAccount: string;
  setTransactionAccount: (account: string) => void;
  transactionPaid: boolean;
  setTransactionPaid: (value: boolean) => void;
  isRecurring: boolean;
  setIsRecurring: (value: boolean) => void;
  recurringMonths: number;
  setRecurringMonths: (value: number) => void;
  installmentCount: number;
  setInstallmentCount: (value: number) => void;
  isEditing: boolean;
  /** Editando uma ocorrência de série: escolhe se a mudança vale só para ela ou também para as próximas. */
  series?: { applyToFollowing: boolean; setApplyToFollowing: (value: boolean) => void } | null;
  /** Abre já chamando a câmera para ler um recibo; `onScanStarted` avisa que o pedido foi atendido. */
  scanOnOpen?: boolean;
  onScanStarted?: () => void;
  formatCurrency: (value: string) => string;
  onSave: () => void;
  /** Exclui uma categoria criada pelo usuário (as padrão não podem ser apagadas). */
  onDeleteCategory: (id: number) => Promise<void>;
}

export function TransactionModal({
  visible,
  onClose,
  transactionType,
  setTransactionType,
  transactionTitle,
  setTransactionTitle,
  transactionAmount,
  setTransactionAmount,
  transactionDate,
  setTransactionDate,
  transactionCategory,
  setTransactionCategory,
  transactionAccount,
  setTransactionAccount,
  transactionPaid,
  setTransactionPaid,
  isRecurring,
  setIsRecurring,
  recurringMonths,
  setRecurringMonths,
  installmentCount,
  setInstallmentCount,
  isEditing,
  series = null,
  scanOnOpen = false,
  onScanStarted,
  formatCurrency,
  onSave,
  onDeleteCategory,
}: TransactionModalProps) {
  const theme = useTheme();
  const { colors } = theme;
  const { options: accountOptions, remove: removeAccount, refresh: refreshAccounts } = useAccounts();
  const { categories: dbCategories, isLoading: isLoadingCategories, refresh: fetchCategories } =
    useCategoryOptions(visible);
  const { isScanning: isScanningReceipt, scanError, scanFromCamera: handleScanFromCamera, scanFromLibrary: handleScanFromLibrary } =
    useReceiptScan({
      setTransactionType,
      setTransactionTitle,
      setTransactionAmount,
      setTransactionDate,
      setTransactionCategory,
    });

  const customIncomeCategories = dbCategories
    .filter((c) => String(c.type).trim().toLowerCase() === "income")
    .map((c) => String(c.name).trim());

  const customExpenseCategories = dbCategories
    .filter((c) => String(c.type).trim().toLowerCase() !== "income")
    .map((c) => String(c.name).trim());

  let displayCategories =
    transactionType === "income"
      ? [...DEFAULT_INCOME_CATEGORIES, ...customIncomeCategories]
      : [...DEFAULT_EXPENSE_CATEGORIES, ...customExpenseCategories];

  displayCategories = Array.from(new Set(displayCategories));

  const defaultCategories =
    transactionType === "income"
      ? DEFAULT_INCOME_CATEGORIES
      : DEFAULT_EXPENSE_CATEGORIES;

  // Só as categorias criadas pelo usuário (fora da lista padrão) podem ser excluídas.
  const findDeletableCategory = (name: string) => {
    if (defaultCategories.includes(name)) return null;
    return (
      dbCategories.find(
        (c) =>
          String(c.name).trim() === name &&
          (String(c.type).trim().toLowerCase() === "income") ===
            (transactionType === "income"),
      ) ?? null
    );
  };

  const categoryManager = useInlineEntityManager<CategoryRow>({
    selectedValue: transactionCategory,
    setSelectedValue: setTransactionCategory,
    fallbackValue: defaultCategories[0],
    valueOf: (category) => String(category.name).trim(),
    remove: async (category) => {
      await onDeleteCategory(category.id);
      await fetchCategories();
    },
  });

  const accountManager = useInlineEntityManager<{ id: number; name: string }>({
    selectedValue: transactionAccount,
    setSelectedValue: setTransactionAccount,
    fallbackValue: DEFAULT_ACCOUNT_NAME,
    valueOf: (account) => account.name,
    remove: async (account) => {
      await removeAccount(account.id);
    },
  });

  const titleHistory = useTitleHistory(visible && !isEditing);

  // Atalho "Recibo" do Início: a câmera abre junto com o formulário (cancelar deixa ele aberto, com a galeria à mão).
  const startScan = useStableCallback(() => {
    onScanStarted?.();
    void handleScanFromCamera();
  });
  useEffect(() => {
    if (visible && scanOnOpen) startScan();
  }, [visible, scanOnOpen, startScan]);

  useBackToClose(visible, onClose);

  if (!visible) return null;

  // Trocar Receita/Despesa: se a categoria atual não é do novo tipo, cai numa padrão dele.
  const selectType = (type: "income" | "expense") => {
    setTransactionType(type);
    if (type === "income") {
      if (![...DEFAULT_INCOME_CATEGORIES, ...customIncomeCategories].includes(transactionCategory)) {
        setTransactionCategory("Salário");
      }
    } else if (
      !DEFAULT_EXPENSE_CATEGORIES.includes(transactionCategory) &&
      !customExpenseCategories.includes(transactionCategory)
    ) {
      setTransactionCategory("Alimentação");
    }
  };

  // Categoria ou conta apagada desde então não volta: fica a que já estava escolhida (ou a padrão do tipo).
  const suggestedCategory = ({ type, category }: TitleSuggestion) => {
    const known = type === "income" ? [...DEFAULT_INCOME_CATEGORIES, ...customIncomeCategories] : [...DEFAULT_EXPENSE_CATEGORIES, ...customExpenseCategories];
    return known.includes(category) ? category : null;
  };
  const suggestedAccount = ({ account }: TitleSuggestion) => accountOptions.find((option) => option.name === account)?.name ?? null;
  const applySuggestion = (item: TitleSuggestion) => {
    selectType(item.type);
    setTransactionTitle(item.title);
    const category = suggestedCategory(item);
    if (category) setTransactionCategory(category);
    const account = suggestedAccount(item);
    if (account) setTransactionAccount(account);
  };
  // A que já está toda preenchida no formulário não precisa continuar aparecendo.
  const isApplied = (item: TitleSuggestion) =>
    item.title === transactionTitle.trim() &&
    item.type === transactionType &&
    (suggestedCategory(item) ?? transactionCategory) === transactionCategory &&
    (suggestedAccount(item) ?? transactionAccount) === transactionAccount;
  const suggestions = isEditing ? [] : suggestTitles(titleHistory, transactionTitle).filter((item) => !isApplied(item));

  const numericAmount = Number(
    String(transactionAmount).replace(/\./g, "").replace(",", "."),
  );
  const hasValidAmount = !isNaN(numericAmount) && numericAmount > 0;

  return (
    <>
      <Animated.View
        entering={FadeIn.duration(200)}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: modalScrim(theme, 0.6),
          justifyContent: "flex-start",
          paddingTop: 60,
          zIndex: 999,
          elevation: 999,
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ maxHeight: "85%" }}
        >
          <Animated.ScrollView
            entering={FadeInDown.duration(250).springify().damping(18)}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              ...modalCard(theme),
              borderRadius: 24,
              marginHorizontal: 16,
              padding: 24,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 24,
              }}
            >
              <Text
                style={{ color: colors.textPrimary, fontSize: 20, fontWeight: "bold" }}
              >
                {isEditing ? "Editar transação" : "Nova transação"}
              </Text>
              <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={8}>
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <TypeTabs value={transactionType} onSelect={selectType} />

            {!isEditing && (
              <ReceiptScanButtons
                isScanning={isScanningReceipt}
                error={scanError}
                onCamera={handleScanFromCamera}
                onLibrary={handleScanFromLibrary}
              />
            )}

            <TransactionMainFields
              title={transactionTitle}
              onChangeTitle={setTransactionTitle}
              amount={transactionAmount}
              onChangeAmount={setTransactionAmount}
              formatCurrency={formatCurrency}
              date={transactionDate}
              onChangeDate={setTransactionDate}
              accentColor={transactionType === "income" ? colors.income : colors.expense}
              suggestions={suggestions}
              onPick={applySuggestion}
            />

            <ChipPicker
              label="Categoria"
              onCreate={categoryManager.openCreateModal}
              loading={isLoadingCategories}
              options={displayCategories.map((catName) => {
                const deletable = findDeletableCategory(catName);
                return {
                  key: catName,
                  label: catName,
                  selected: transactionCategory === catName,
                  onPress: () => setTransactionCategory(catName),
                  onDelete: deletable ? () => categoryManager.requestDelete(deletable) : undefined,
                };
              })}
            />

            <ChipPicker
              label="Conta"
              onCreate={accountManager.openCreateModal}
              options={accountOptions.map((option) => ({
                key: option.name,
                label: option.name,
                color: option.color,
                selected: transactionAccount === option.name,
                onPress: () => setTransactionAccount(option.name),
                onDelete:
                  option.id !== null
                    ? () => accountManager.requestDelete({ id: option.id as number, name: option.name })
                    : undefined,
              }))}
            />

            {/* RECORRÊNCIA / PARCELAMENTO */}
            {!isEditing && (
              <InstallmentRecurrenceFields
                isRecurring={isRecurring}
                setIsRecurring={setIsRecurring}
                recurringMonths={recurringMonths}
                setRecurringMonths={setRecurringMonths}
                installmentCount={installmentCount}
                setInstallmentCount={setInstallmentCount}
                numericAmount={numericAmount}
                hasValidAmount={hasValidAmount}
              />
            )}

            {series ? <SeriesScopeField {...series} /> : null}

            <PaidSwitch
              type={transactionType}
              value={transactionPaid}
              onChange={setTransactionPaid}
              repeats={!isEditing && (isRecurring || installmentCount > 1)}
            />

            <AppButton label="Salvar transação" onPress={onSave} />
          </Animated.ScrollView>
        </KeyboardAvoidingView>
      </Animated.View>

      {/* MODAL DE CRIAR CATEGORIA */}
      <CategoryModal
        visible={categoryManager.isCreateModalVisible}
        onClose={categoryManager.closeCreateModal}
        transactionType={transactionType}
        onSave={(novaCategoria, tipoEscolhido) => {
          categoryManager.closeCreateModal();
          setTransactionType(tipoEscolhido);
          setTransactionCategory(String(novaCategoria).trim());
          fetchCategories();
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

      {/* MODAL DE CRIAR CONTA */}
      <AccountModal
        visible={accountManager.isCreateModalVisible}
        onClose={accountManager.closeCreateModal}
        onSave={(novaConta) => {
          accountManager.closeCreateModal();
          setTransactionAccount(novaConta);
          refreshAccounts();
        }}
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
