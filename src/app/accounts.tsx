import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { TouchableOpacity, View } from "react-native";

import { AccountModal } from "../components/forms/AccountModal";
import { ConfirmModal } from "../components/common/ConfirmModal";
import { EmptyState } from "../components/common/EmptyState";
import { SettingsRow, SettingsSection } from "../components/settings/Settings";
import { SettingsScreen } from "../components/settings/SettingsScreen";
import { TransferModal } from "../components/TransferModal";
import { useAccounts } from "../hooks/useAccounts";
import { notifyCardsChanged } from "../services/cardsEvents";
import { makeStyles, useTheme } from "../theme";
import type { AccountRow } from "../types";

/** Gerenciar contas/carteiras: criar, ver e excluir (ver hooks/useAccounts). */
export default function AccountsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { accounts, isLoading, remove, refresh } = useAccounts();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<AccountRow | null>(null);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    await remove(target.id);
  };

  return (
    <SettingsScreen
      title="Contas"
      after={
        <>
          <AccountModal
            visible={isCreateOpen}
            onClose={() => setIsCreateOpen(false)}
            onSave={() => {
              setIsCreateOpen(false);
              refresh();
            }}
          />

          <TransferModal
            visible={isTransferOpen}
            onClose={() => setIsTransferOpen(false)}
            onDone={() => {
              setIsTransferOpen(false);
              // A tela de contas fica fora do painel (como a Lixeira): avisa para o painel reler as transações.
              notifyCardsChanged();
            }}
          />

          <ConfirmModal
            visible={pendingDelete !== null}
            title="Excluir conta"
            message={
              pendingDelete
                ? `Excluir a conta "${pendingDelete.name}"? As transações e cartões já registrados nela continuam existindo, só deixam de aparecer atrelados a essa conta.`
                : ""
            }
            confirmLabel="Excluir"
            destructive
            onCancel={() => setPendingDelete(null)}
            onConfirm={confirmDelete}
          />
        </>
      }
    >
      <SettingsSection
        title="Suas contas"
        footer="Contas ajudam a separar o saldo (ex: carteira, poupança, outro banco). Toda transação e cartão de crédito pertence a uma conta — sem escolher, cai na Conta principal."
      >
        {!isLoading && accounts.length === 0 ? (
          <EmptyState
            compact
            icon="wallet-outline"
            title="Só a Conta principal"
            message="Nenhuma conta cadastrada ainda além da Conta principal. Crie uma para começar a separar o saldo."
          />
        ) : (
          accounts.map((account) => (
            <SettingsRow
              key={account.id}
              title={account.name}
              leading={
                <View style={styles.colorBox}>
                  <View style={[styles.dot, { backgroundColor: account.color }]} />
                </View>
              }
              right={
                <TouchableOpacity
                  onPress={() => setPendingDelete(account)}
                  style={styles.deleteButton}
                  accessibilityRole="button"
                  accessibilityLabel={`Excluir a conta ${account.name}`}
                  hitSlop={8}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.expense} />
                </TouchableOpacity>
              }
            />
          ))
        )}
      </SettingsSection>

      <SettingsSection>
        <SettingsRow icon="add" title="Nova conta" chevron onPress={() => setIsCreateOpen(true)} />
        <SettingsRow
          icon="swap-horizontal-outline"
          title="Transferir entre contas"
          tone="accent"
          chevron
          onPress={() => setIsTransferOpen(true)}
        />
      </SettingsSection>
    </SettingsScreen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  colorBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  deleteButton: { padding: 4 },
}));
