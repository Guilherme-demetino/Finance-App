import { useState, type ReactNode } from "react";
import { Modal, View } from "react-native";

import { DEFAULT_ACCOUNT_NAME } from "../../database/accounts";
import { useAccounts } from "../../hooks/useAccounts";
import { Text, makeStyles, modalCard, modalScrim, useTheme } from "../../theme";
import { AppButton } from "../common/AppButton";
import { AccountPicker } from "./AccountPicker";

interface AccountChoiceModalProps {
  title: string;
  message: string;
  confirmLabel: string;
  /** Botão de confirmar em verde cheio (dinheiro que se acerta), em vez do comum. */
  highlight?: boolean;
  /** Campos entre a mensagem e a conta. Com eles, o cartão sobe para o teclado não cobrir os botões. */
  children?: ReactNode;
  onCancel: () => void;
  onConfirm: (account: string) => void;
}

/**
 * "Em qual conta?", antes de confirmar uma ação. Só deve ser montado quando for aparecer: assim abre
 * sempre na conta padrão e com a lista de contas atualizada.
 */
export function AccountChoiceModal({
  title,
  message,
  confirmLabel,
  highlight = false,
  children,
  onCancel,
  onConfirm,
}: AccountChoiceModalProps) {
  const theme = useTheme();
  const styles = useStyles();
  const { options, refresh } = useAccounts();
  const [account, setAccount] = useState(DEFAULT_ACCOUNT_NAME);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.overlay, children ? styles.atTop : null, { backgroundColor: modalScrim(theme, 0.6) }]}>
        <View style={[modalCard(theme), styles.card]}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          {children}
          <AccountPicker label="Em qual conta?" options={options} selected={account} onSelect={setAccount} onCreated={refresh} />
          <View style={styles.buttons}>
            <AppButton label="Cancelar" variant="ghost" onPress={onCancel} style={styles.button} />
            <AppButton
              label={confirmLabel}
              variant={highlight ? "primary" : "secondary"}
              onPress={() => onConfirm(account)}
              style={[styles.button, highlight && styles.highlight]}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  overlay: { flex: 1, justifyContent: "center", padding: 24 },
  atTop: { justifyContent: "flex-start", paddingTop: 60 },
  card: { borderRadius: 20, padding: 24 },
  title: { color: colors.textPrimary, fontSize: 18, fontWeight: "bold", marginBottom: 8 },
  message: { color: colors.textSecondary, fontSize: 14, lineHeight: 20, marginBottom: 20 },
  buttons: { flexDirection: "row", gap: 12 },
  button: { flex: 1 },
  highlight: { backgroundColor: colors.income, borderColor: colors.income },
}));
