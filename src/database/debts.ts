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
  /** Parcelas mensais a partir de `dueDate`; sem isso, de uma vez. */
  installments?: number | null;
}

export async function createDebt(data: DebtInput): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "INSERT INTO debts (person, amount, type, description, date, status, due_date, installments) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)",
    [data.person, data.amount, data.type, data.description, data.date, data.dueDate, data.installments ?? null],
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
    "UPDATE debts SET person = ?, amount = ?, type = ?, description = ?, due_date = ?, installments = ?, paid_amount = ? WHERE id = ? AND status = 'pending'",
    [data.person, data.amount, data.type, data.description, data.dueDate, data.installments ?? null, data.paidAmount, id],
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

/**
 * Desfaz um pagamento: a dívida volta a dever esse valor e o lançamento criado some de vez (na Lixeira, restaurar
 * contaria o dinheiro sem abater a dívida).
 */
export async function undoDebtPayment(id: number, amount: number, transactionId: number | null): Promise<void> {
  const db = await getDatabase();
  db.withTransactionSync(() => {
    db.runSync(
      "UPDATE debts SET paid_amount = MAX(0, ROUND(paid_amount - ?, 2)), status = 'pending', settled_date = NULL WHERE id = ?",
      amount,
      id,
    );
    if (transactionId !== null) db.runSync("DELETE FROM transactions WHERE id = ?", transactionId);
  });
}

export async function deleteDebt(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync("DELETE FROM debts WHERE id = ?", [id]);
}
