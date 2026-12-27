import { Ionicons } from "@expo/vector-icons";
import { useState, type ReactNode } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SortModal, type SortOption } from "./FilterModals";
import { SeriesManagerModal } from "./SeriesManagerModal";
import { TransactionHistoryRow } from "./TransactionHistoryRow";
import type { DisplayTransaction } from "../../types";
import { EmptyState } from "../common/EmptyState";
import { SkeletonRows } from "../common/Skeleton";
import { useLoadingPlaceholder } from "../../hooks/useLoadingPlaceholder";
import { ScalePressable } from "../common/ScalePressable";
import { formatCurrency } from "../../utils/currency";
import { parseDateString } from "../../utils/dates";
import type { HistorySort, HistoryType, HistoryView } from "../../utils/history/historyFilters";
import { groupByDay } from "../../utils/history/historyGroups";
import { Text, TextInput, makeStyles, useTheme } from "../../theme";

/** Filtros rápidos por tipo, em pílula: a ativa fica destacada na cor do texto (como as abas do YouTube). */
const TYPE_FILTERS: { key: HistoryType; label: string }[] = [
  { key: "all", label: "Todas" },
  { key: "income", label: "Receitas" },
  { key: "expense", label: "Despesas" },
];

const SORT_OPTIONS: SortOption<HistorySort>[] = [
  { key: "recent", label: "Mais recente", icon: "time-outline" },
  { key: "oldest", label: "Mais antigo", icon: "hourglass-outline" },
  { key: "highest", label: "Maior valor", icon: "trending-up-outline" },
  { key: "lowest", label: "Menor valor", icon: "trending-down-outline" },
];

interface TransactionsHistoryListProps {
  transactions: DisplayTransaction[];
  hasAnyTransactions?: boolean;
  isLoading?: boolean;
  searchText: string;
  setSearchText: (text: string) => void;
  /** Tipo mostrado e ordem da lista (a tela guarda os últimos usados). */
  view: HistoryView;
  setView: (view: HistoryView) => void;
  /** Ação do estado vazio quando ainda não há transação no período ("Nova transação"). */
  onAddTransaction?: () => void;
  /** Ação do estado vazio quando a busca/filtros escondem tudo: limpa os filtros avançados. */
  onClearFilters?: () => void;
  /** Botão "Filtros", no começo da fileira de pílulas (filtros rápidos e ordem). */
  filtersButton?: ReactNode;
  /** Sob as pílulas: etiquetas dos filtros avançados ativos e o resumo. */
  filtersBar?: ReactNode;
  /** Esconde o "apagar tudo" (a busca e o tipo também escondem): com filtros ele apagaria o mês inteiro, não o que aparece na lista. */
  hideDeleteAll?: boolean;
  onEditTransaction: (item: DisplayTransaction) => void;
  onDeleteTransaction: (id: string) => void;
  onDeleteAll: () => void;
  onDeleteSeriesFromHere: (groupId: string, fromId: number) => void;
  onDeleteSeries: (groupId: string) => void;
  /** Apaga as duas pontas de uma transferência entre contas de uma vez. */
  onDeleteTransferGroup: (transferGroupId: string) => void;
}

export function TransactionsHistoryList({
  transactions,
  hasAnyTransactions = transactions.length > 0,
  isLoading = false,
  searchText,
  setSearchText,
  view,
  setView,
  onAddTransaction,
  onClearFilters,
  filtersButton = null,
  filtersBar = null,
  hideDeleteAll = false,
  onEditTransaction,
  onDeleteTransaction,
  onDeleteAll,
  onDeleteSeriesFromHere,
  onDeleteSeries,
  onDeleteTransferGroup,
}: TransactionsHistoryListProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { type: filter, sort: sortBy } = view;
  const [isSortModalOpen, setIsSortModalOpen] = useState(false);
  const [seriesTransaction, setSeriesTransaction] =
    useState<DisplayTransaction | null>(null);
  // Blocos cinza no formato das linhas enquanto lê o banco; recarregar depois de salvar não pisca.
  const showPlaceholder = useLoadingPlaceholder(isLoading, hasAnyTransactions);
  const currentSortOption =
    SORT_OPTIONS.find((option) => option.key === sortBy) ?? SORT_OPTIONS[0];

  const filteredByType = transactions.filter((item) => {
    if (filter === "income") return item.type === "income";
    if (filter === "expense") return item.type === "expense";
    return true;
  });

  const sortedTransactions = [...filteredByType].sort((a, b) => {
    if (sortBy === "highest") return b.amount - a.amount;
    if (sortBy === "lowest") return a.amount - b.amount;

    const timeA = parseDateString(a.date).getTime();
    const timeB = parseDateString(b.date).getTime();

    if (timeA === timeB) {
      const idA = Number(a.id) || 0;
      const idB = Number(b.id) || 0;
      return sortBy === "oldest" ? idA - idB : idB - idA;
    }

    if (sortBy === "oldest") return timeA - timeB;
    return timeB - timeA;
  });

  // Por data, a lista vem agrupada por dia (com o saldo do dia); por valor, fica numa lista só.
  const groupedByDay = sortBy === "recent" || sortBy === "oldest";
  const dayGroups = groupedByDay ? groupByDay(sortedTransactions, new Date()) : [];

  const renderRow = (item: DisplayTransaction, index: number) => (
    <TransactionHistoryRow
      key={item.id}
      item={item}
      hideDate={groupedByDay}
      animationDelay={Math.min(index, 8) * 40}
      onEdit={onEditTransaction}
      onDelete={onDeleteTransaction}
      onDeleteTransferGroup={onDeleteTransferGroup}
      onOpenSeries={setSeriesTransaction}
    />
  );

  return (
    <View style={{ marginTop: 12, paddingHorizontal: 4 }}>
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          Histórico
        </Text>
        {transactions.length > 0 && !hideDeleteAll && filter === "all" && searchText.trim() === "" && (
          <TouchableOpacity
            onPress={onDeleteAll}
            accessibilityRole="button"
            accessibilityLabel="Apagar todas as transações do período"
            style={styles.roundButton}
          >
            <Ionicons name="trash-outline" size={18} color={colors.expense} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.search}>
        <Ionicons name="search-outline" size={18} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por descrição ou categoria"
          placeholderTextColor={colors.textPlaceholder}
          value={searchText}
          onChangeText={setSearchText}
          accessibilityLabel="Buscar transação"
        />
      </View>

      {/* Fileira de pílulas: Filtros, filtros rápidos por tipo e a ordem. Desliza para o lado se não couber. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.pillsScroll}
        contentContainerStyle={styles.pills}
      >
        {filtersButton}
        {TYPE_FILTERS.map((option) => {
          const isActive = filter === option.key;
          return (
            <ScalePressable
              key={option.key}
              onPress={() => setView({ ...view, type: option.key })}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              style={[styles.pill, isActive && styles.pillActive]}
            >
              <Text style={[styles.pillText, isActive && styles.pillTextActive]}>{option.label}</Text>
            </ScalePressable>
          );
        })}
        <TouchableOpacity
          onPress={() => setIsSortModalOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`Ordenar por ${currentSortOption.label}`}
          style={styles.pill}
        >
          <Ionicons name="swap-vertical-outline" size={16} color={colors.textSecondary} />
          <Text style={styles.pillText}>{currentSortOption.label}</Text>
          <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
        </TouchableOpacity>
      </ScrollView>

      {filtersBar}

      <SortModal
        visible={isSortModalOpen}
        onClose={() => setIsSortModalOpen(false)}
        options={SORT_OPTIONS}
        selectedKey={sortBy}
        onSelect={(sort) => setView({ ...view, sort })}
      />

      {showPlaceholder ? (
        <View style={styles.placeholder}>
          <SkeletonRows count={6} withHeader={groupedByDay} />
        </View>
      ) : sortedTransactions.length === 0 ? (
        <Animated.View entering={FadeIn.duration(300)}>
          {hasAnyTransactions ? (
            <EmptyState
              icon="search-outline"
              title="Nenhuma transação encontrada"
              message="Tente ajustar a busca ou os filtros selecionados."
              actionLabel={onClearFilters ? "Limpar busca e filtros" : undefined}
              onAction={
                onClearFilters
                  ? () => {
                      setSearchText("");
                      setView({ ...view, type: "all" });
                      onClearFilters();
                    }
                  : undefined
              }
            />
          ) : (
            <EmptyState
              icon="receipt-outline"
              title="Nenhuma transação ainda"
              message="Registre sua primeira receita ou despesa deste mês."
              actionLabel={onAddTransaction ? "Nova transação" : undefined}
              onAction={onAddTransaction}
            />
          )}
        </Animated.View>
      ) : groupedByDay ? (
        dayGroups.map((group) => (
          <View key={group.date} style={styles.dayGroup}>
            <View style={styles.dayHeader}>
              <Text style={styles.dayLabel}>{group.label}</Text>
              <Text style={styles.dayTotal}>
                {formatCurrency(group.total, {
                  forceSign: group.total > 0 ? "+" : group.total < 0 ? "-" : undefined,
                })}
              </Text>
            </View>
            {group.items.map((item) => renderRow(item, sortedTransactions.indexOf(item)))}
          </View>
        ))
      ) : (
        sortedTransactions.map(renderRow)
      )}

      <SeriesManagerModal
        visible={!!seriesTransaction}
        transaction={seriesTransaction}
        onClose={() => setSeriesTransaction(null)}
        onDeleteOccurrence={onDeleteTransaction}
        onDeleteFromHere={onDeleteSeriesFromHere}
        onDeleteSeries={onDeleteSeries}
      />
    </View>
  );
}

const useStyles = makeStyles(({ colors, highContrast }) => ({
  placeholder: { paddingTop: 8 },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: "800", letterSpacing: -0.3 },
  roundButton: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  searchInput: { flex: 1, color: colors.textPrimary, fontSize: 15, paddingVertical: 10 },
  // A fileira encosta na borda direita da tela, para ficar claro que dá para deslizar.
  pillsScroll: { marginRight: -24, marginBottom: 12 },
  pills: { flexDirection: "row", alignItems: "center", gap: 8, paddingRight: 24 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.surfaceAlt,
    borderWidth: highContrast ? 1 : 0,
    borderColor: colors.border,
  },
  pillActive: { backgroundColor: colors.textPrimary },
  pillText: { color: colors.textPrimary, fontSize: 14, fontWeight: "500" },
  pillTextActive: { color: colors.background, fontWeight: "700" },
  dayGroup: { marginBottom: 8 },
  dayHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  dayLabel: { color: colors.textSecondary, fontSize: 13, fontWeight: "600" },
  dayTotal: { color: colors.textMuted, fontSize: 13 },
}));
