import { getDatabase } from "./sqlite";
import type { DebtRow, DebtType } from "../types";

export async function getAllDebts(): Promise<DebtRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<DebtRow>("SELECT * FROM debts ORDER BY id DESC");
}

export interface DebtInput {
  person: string;
  amount: number;
  type: DebtType;
  description: string | null;
  date: string;
  dueDate: string | null;
}

export async function createDebt(data: DebtInput): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "INSERT INTO debts (person, amount, type, description, date, status, due_date) VALUES (?, ?, ?, ?, ?, 'pending', ?)",
    [data.person, data.amount, data.type, data.description, data.date, data.dueDate],
  );
}

export interface DebtUpdate extends Omit<DebtInput, "date"> {
  /** Quanto já foi acertado (corrigir aqui não mexe no saldo). */
  paidAmount: number;
}

/** Corrige uma dívida pendente. A quitada não muda: o dinheiro dela já entrou no saldo. */
export async function updateDebt(id: number, data: DebtUpdate): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE debts SET person = ?, amount = ?, type = ?, description = ?, due_date = ?, paid_amount = ? WHERE id = ? AND status = 'pending'",
    [data.person, data.amount, data.type, data.description, data.dueDate, data.paidAmount, id],
  );
}

/**
 * Registra um pagamento, total ou de uma parte: quando completa o valor, a dívida fica quitada nessa data.
 * No UPDATE do SQLite, o lado direito sempre lê os valores de antes.
 */
export async function registerDebtPayment(id: number, amount: number, date: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE debts SET
       paid_amount = ROUND(paid_amount + ?, 2),
       status = CASE WHEN ROUND(amount - paid_amount - ?, 2) <= 0 THEN 'settled' ELSE status END,
       settled_date = CASE WHEN ROUND(amount - paid_amount - ?, 2) <= 0 THEN ? ELSE settled_date END
     WHERE id = ? AND status = 'pending'`,
    [amount, amount, amount, date, id],
  );
}

export async function deleteDebt(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync("DELETE FROM debts WHERE id = ?", [id]);
}
