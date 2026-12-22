import { getDatabase } from "./sqlite";

/**
 * Lê o PIN legado (texto puro, de antes do expo-secure-store), se existir.
 * Usado só para a migração automática de instalações antigas.
 */
export async function getLegacyPin(): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ pin: string }>(
    "SELECT pin FROM security LIMIT 1",
  );
  return row?.pin ?? null;
}

/** Remove o registro legado depois que o PIN já foi migrado pro SecureStore. */
export async function clearLegacyPin(): Promise<void> {
  const db = await getDatabase();
  db.runSync("DELETE FROM security");
}

// Só o que a pessoa lançou: nome, categorias e contas existem antes mesmo de haver PIN.
const USER_DATA_TABLES = [
  "transactions",
  "debts",
  "savings_goals",
  "credit_cards",
  "subscriptions",
  "budgets",
  "category_budgets",
];

/** Já há dados financeiros no app? Sem PIN salvo, isso separa o primeiro acesso de um PIN que se perdeu. */
export async function hasFinancialData(): Promise<boolean> {
  const db = await getDatabase();
  const checks = USER_DATA_TABLES.map((table) => `EXISTS(SELECT 1 FROM ${table})`).join(" OR ");
  const row = await db.getFirstAsync<{ found: number }>(`SELECT (${checks}) AS found`);
  return row?.found === 1;
}
