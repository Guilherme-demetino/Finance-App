import { createContext, useMemo, type ReactNode } from "react";

import { useRememberedState } from "../hooks/useRememberedState";
import { loadLastAccount, saveLastAccount } from "../services/lastSelectionStorage";
import { useRequiredContext } from "./useRequiredContext";

interface AccountFilterContextValue {
  /** null = todas as contas juntas (o padrão). */
  selectedAccount: string | null;
  setSelectedAccount: (value: string | null) => void;
}

const AccountFilterContext = createContext<AccountFilterContextValue | null>(null);

/**
 * Qual conta o painel está mostrando (Início, Orçamento e Histórico) — "todas" por padrão.
 * A última escolha fica salva; se aquela conta não existe mais, volta para "todas".
 */
export function AccountFilterProvider({ children }: { children: ReactNode }) {
  const [selectedAccount, setSelectedAccount] = useRememberedState<string | null>(
    null,
    loadLastAccount,
    saveLastAccount,
  );

  const value = useMemo(
    () => ({ selectedAccount, setSelectedAccount }),
    [selectedAccount, setSelectedAccount],
  );

  return <AccountFilterContext.Provider value={value}>{children}</AccountFilterContext.Provider>;
}

export function useAccountFilter() {
  return useRequiredContext(AccountFilterContext, "useAccountFilter", "AccountFilterProvider");
}
