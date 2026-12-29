import { getDatabase } from "./sqlite";
import { DEFAULT_ACCOUNT_NAME } from "./accounts";
import type { TransactionRow, TransactionType } from "../types";
import { addMonthsToDateString, getMonthlyDates, isUntilToday } from "../utils/dates";
import { splitAmountIntoInstallments } from "../utils/currency";
import { planSeriesEdit } from "../utils/seriesEdit";
import { planRemainingInstallments } from "../utils/installments";
import { isDateInRange, yearsInRange, type DateRange } from "../utils/history/historyFilters";
import type { TitleHistoryRow } from "../utils/titleSuggestions";
import type { CategoryUsageRow } from "../utils/categoryChoices";
import { TRASH_RETENTION_DAYS } from "../utils/trash";

/** Quando quem chama não escolhe uma conta (dívidas, importação, onboarding), tudo entra na conta padrão. */
function resolveAccount(account: string | undefined): string {
  const trimmed = (account || "").trim();
  return trimmed || DEFAULT_ACCOUNT_NAME;
}

/**
 * A marca de paga/recebida que vai para o banco. Sem escolha de quem chama, vale a data: até hoje, já aconteceu.
 * Na série, `data.paid` é só da primeira ocorrência (ver paidInSeries).
 */
function resolvePaid(paid: boolean | undefined, date: string): number {
  return (paid ?? isUntilToday(date)) ? 1 : 0;
}

/** As ocorrências seguintes de uma série: pendentes, menos as que já passaram quando a primeira já foi paga. */
function paidInSeries(data: TransactionInput, index: number, date: string): number {
  return resolvePaid(index === 0 || data.paid === false ? data.paid : undefined, date);
}

// Menor número de meses aceito para uma recorrência — abaixo disso não
// faz sentido chamar de "recorrente".
const MIN_RECURRING_MONTHS = 2;

function generateRecurrenceGroupId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

type Db = Awaited<ReturnType<typeof getDatabase>>;

/**
 * Compras de cartão de crédito viram despesas (ver database/creditCards). Apagar a despesa no Histórico tira a compra
 * do cartão também, senão ela ficaria na fatura sem gasto correspondente.
 */
function pruneCardPurchases(db: Db): void {
  db.runSync(
    "DELETE FROM card_purchases WHERE transaction_id IS NOT NULL AND transaction_id NOT IN (SELECT id FROM transactions)",
  );
}

// Todas as leituras "ativas" abaixo ignoram o que está na Lixeira (deleted_at IS NOT NULL): para o resto do app, uma
// transação excluída não existe mais, mesmo que a linha ainda esteja na tabela por um tempo (ver utils/trash.ts).

export async function getAllTransactions(): Promise<TransactionRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<TransactionRow>(
    "SELECT * FROM transactions WHERE deleted_at IS NULL ORDER BY id DESC",
  );
}

/**
 * Um registro por título e tipo (o lançamento mais novo), do mais novo para o mais antigo, para sugerir no formulário.
 * Transferências e compras no cartão ficam de fora: não são lançadas por ele.
 */
export async function getTitleHistory(): Promise<TitleHistoryRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<TitleHistoryRow>(
    // Com MAX(id), o SQLite traz as outras colunas da mesma linha do id mais alto.
    `SELECT description, type, category_id, account, MAX(id) AS last_id FROM transactions
     WHERE deleted_at IS NULL AND transfer_group_id IS NULL
       AND id NOT IN (SELECT transaction_id FROM card_purchases WHERE transaction_id IS NOT NULL)
     GROUP BY description, type ORDER BY last_id DESC`,
  );
}

/**
 * As categorias mais usadas nos últimos lançamentos, da mais para a menos usada (no empate, a mais recente).
 * Uma série conta uma vez só; transferências e compras no cartão ficam de fora, como em getTitleHistory.
 */
export async function getCategoryUsage(): Promise<CategoryUsageRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<CategoryUsageRow>(
    `SELECT type, category_id FROM (
       SELECT type, category_id, MAX(id) AS last_id FROM transactions
       WHERE deleted_at IS NULL AND transfer_group_id IS NULL AND category_id IS NOT NULL
         AND id NOT IN (SELECT transaction_id FROM card_purchases WHERE transaction_id IS NOT NULL)
       GROUP BY COALESCE(recurrence_group_id, 'avulsa-' || id), type, category_id
       ORDER BY last_id DESC LIMIT 200
     ) GROUP BY type, category_id ORDER BY COUNT(*) DESC, MAX(last_id) DESC`,
  );
}

/**
 * Despesas parceladas ou recorrentes (as que têm um vencimento pela frente).
 * A data fica em DD/MM/AAAA, então o filtro por "de hoje em diante" é de quem chama.
 */
export async function getRecurringExpenses(): Promise<TransactionRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<TransactionRow>(
    "SELECT * FROM transactions WHERE type = 'expense' AND recurrence_type IS NOT NULL AND deleted_at IS NULL",
  );
}

/**
 * Transações de um ano inteiro (datas no formato DD/MM/AAAA). Traz só o que o
 * painel precisa em vez da tabela toda; o mês é filtrado em cima desse recorte.
 */
export async function getTransactionsByYear(
  year: string,
): Promise<TransactionRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<TransactionRow>(
    // is_card_purchase: as compras no cartão ficam fora das Contas do mês (quem vence é a fatura).
    `SELECT *, id IN (SELECT transaction_id FROM card_purchases WHERE transaction_id IS NOT NULL) AS is_card_purchase
     FROM transactions WHERE date LIKE ? AND deleted_at IS NULL ORDER BY id DESC`,
    `%/${year}`,
  );
}

/**
 * Transações de um período qualquer (datas DD/MM/AAAA, as duas pontas inclusas), mesmo atravessando
 * meses e anos. As datas ficam como texto, então o banco traz cada ano tocado e o corte fino é feito aqui.
 */
export async function getTransactionsInRange(
  range: DateRange,
): Promise<TransactionRow[]> {
  const years = yearsInRange(range);
  const perYear = await Promise.all(years.map((year) => getTransactionsByYear(year)));
  return perYear.flat().filter((row) => isDateInRange(row.date, range));
}

/**
 * O que ainda não foi pago ou recebido, de qualquer mês: uma conta de novembro continua pendente em dezembro.
 * Transferências e compras no cartão ficam de fora, como nas Contas do mês.
 */
export async function getUnpaidTransactions(): Promise<TransactionRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<TransactionRow>(
    `SELECT * FROM transactions
     WHERE paid = 0 AND deleted_at IS NULL AND transfer_group_id IS NULL
       AND id NOT IN (SELECT transaction_id FROM card_purchases WHERE transaction_id IS NOT NULL)`,
  );
}

/** Transações de um mês/ano específico (formato DD/MM/AAAA). */
export async function getTransactionsByMonth(
  monthNumber: string,
  year: string,
): Promise<TransactionRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<TransactionRow>(
    "SELECT * FROM transactions WHERE date LIKE ? AND deleted_at IS NULL ORDER BY id DESC",
    `%/${monthNumber}/${year}`,
  );
}

export interface TransactionInput {
  amount: number;
  date: string;
  description: string;
  type: TransactionType;
  category: string;
  /** Conta/carteira dona da transação. Sem escolha explícita, cai na conta padrão (ver resolveAccount). */
  account?: string;
  /** Já paga/recebida. Sem escolha: ao criar, vale a data (até hoje = sim); ao editar, fica como estava. */
  paid?: boolean;
}

/** Cria a transação e devolve o id dela. */
export async function createTransaction(
  data: TransactionInput,
): Promise<number> {
  const db = await getDatabase();
  const { lastInsertRowId } = db.runSync(
    "INSERT INTO transactions (amount, date, description, type, category_id, account, paid) VALUES (?, ?, ?, ?, ?, ?, ?)",
    data.amount,
    data.date,
    data.description,
    data.type,
    data.category,
    resolveAccount(data.account),
    resolvePaid(data.paid, data.date),
  );
  return lastInsertRowId;
}

/** Marca (ou desmarca) uma transação como paga/recebida. */
export async function setTransactionPaid(id: number, paid: boolean): Promise<void> {
  const db = await getDatabase();
  db.runSync("UPDATE transactions SET paid = ? WHERE id = ?", paid ? 1 : 0, id);
}

export async function updateTransaction(
  id: number,
  data: TransactionInput,
): Promise<void> {
  writeUpdate(await getDatabase(), id, data);
}

/** Edita uma ocorrência e as seguintes da mesma série (ver planSeriesEdit); as da Lixeira ficam como estão. */
export async function updateTransactionAndFollowing(id: number, data: TransactionInput): Promise<void> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<TransactionRow>(
    `SELECT * FROM transactions
     WHERE id = ? OR (id > ? AND deleted_at IS NULL AND recurrence_group_id = (SELECT recurrence_group_id FROM transactions WHERE id = ?))
     ORDER BY id`,
    id,
    id,
    id,
  );
  db.withTransactionSync(() => {
    for (const item of planSeriesEdit(rows, data)) writeUpdate(db, item.id, item.data);
  });
}

function writeUpdate(db: Db, id: number, data: TransactionInput): void {
  db.runSync(
    "UPDATE transactions SET amount = ?, date = ?, description = ?, type = ?, category_id = ?, account = ?, paid = COALESCE(?, paid) WHERE id = ?",
    data.amount,
    data.date,
    data.description,
    data.type,
    data.category,
    resolveAccount(data.account),
    data.paid === undefined ? null : data.paid ? 1 : 0,
    id,
  );
  // Se a despesa é uma compra de cartão, a compra acompanha (valor, data, descrição e categoria).
  db.runSync(
    "UPDATE card_purchases SET amount = ?, date = ?, description = ?, category = ? WHERE transaction_id = ?",
    data.amount,
    data.date,
    data.description,
    data.category,
    id,
  );
}

/**
 * Exclusão com prazo: só marca `deleted_at` (não some da tabela). A transação sai na hora de todas as listas e
 * cálculos, mas fica na Lixeira por alguns dias, com a chance de ser restaurada antes de sumir de vez (ver
 * restoreTransaction e purgeExpiredDeletedTransactions). Se for a despesa de uma compra de cartão, a compra some
 * junto (ver getAllCardPurchases) e volta se a exclusão for desfeita.
 */
export async function deleteTransaction(id: number): Promise<void> {
  const db = await getDatabase();
  db.runSync(
    "UPDATE transactions SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL",
    new Date().toISOString(),
    id,
  );
}

/**
 * Manda para a Lixeira tudo o que atende à condição (ainda ativo) e devolve os ids, para dar para desfazer.
 * `condition` é sempre um texto fixo do código; os valores vão em `params`.
 */
export async function moveToTrash(condition: string, ...params: (string | number)[]): Promise<number[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ id: number }>(
    `SELECT id FROM transactions WHERE deleted_at IS NULL AND (${condition})`,
    ...params,
  );
  const deletedAt = new Date().toISOString();
  db.withTransactionSync(() => {
    for (const { id } of rows) db.runSync("UPDATE transactions SET deleted_at = ? WHERE id = ?", deletedAt, id);
  });
  return rows.map((row) => row.id);
}

/**
 * Manda várias transações para a Lixeira de uma vez (ex.: o mês inteiro). A transferência vai com as duas pontas,
 * mesmo que a outra seja de outra conta: sozinha, ela deixaria o saldo daquela conta errado.
 */
export async function deleteTransactions(ids: number[]): Promise<number[]> {
  if (ids.length === 0) return [];
  const marks = ids.map(() => "?").join(", ");
  return moveToTrash(
    `id IN (${marks}) OR transfer_group_id IN (SELECT transfer_group_id FROM transactions WHERE id IN (${marks}))`,
    ...ids,
    ...ids,
  );
}

/** A própria transação e, numa transferência, também a outra ponta. */
const WITH_TRANSFER_PAIR = "id = ? OR transfer_group_id = (SELECT transfer_group_id FROM transactions WHERE id = ?)";

/** Desfaz a exclusão: a transação volta a valer, como se nunca tivesse sido apagada (a transferência, inteira). */
export async function restoreTransaction(id: number): Promise<void> {
  await restoreTransactions([id]);
}

export async function restoreTransactions(ids: number[]): Promise<void> {
  const db = await getDatabase();
  db.withTransactionSync(() => {
    for (const id of ids) db.runSync(`UPDATE transactions SET deleted_at = NULL WHERE ${WITH_TRANSFER_PAIR}`, id, id);
  });
}

/** As transações na Lixeira (excluídas, ainda não apagadas de vez), da mais recente para a mais antiga. */
export async function getDeletedTransactions(): Promise<TransactionRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<TransactionRow>(
    // id DESC desempata quando duas exclusões caem no mesmo milissegundo.
    "SELECT * FROM transactions WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC, id DESC",
  );
}

/**
 * Apaga uma transação da Lixeira de vez (não dá mais para desfazer). Na transferência, a outra ponta vai junto só se
 * também estiver na Lixeira: versões antigas deixavam restaurar um lado só, e esse lado continua valendo.
 */
export async function permanentlyDeleteTransaction(id: number): Promise<void> {
  const db = await getDatabase();
  db.withTransactionSync(() => {
    db.runSync(`DELETE FROM transactions WHERE deleted_at IS NOT NULL AND (${WITH_TRANSFER_PAIR})`, id, id);
    pruneCardPurchases(db);
  });
}

/**
 * Limpeza da Lixeira: apaga de vez quem já passou dos dias de prazo. Roda ao abrir o painel (ver
 * context/TransactionsContext) — não é um agendamento em segundo plano, só acontece na próxima vez que o app abrir.
 * Devolve quantas foram apagadas.
 */
export async function purgeExpiredDeletedTransactions(now: Date = new Date()): Promise<number> {
  const db = await getDatabase();
  const cutoff = new Date(now.getTime() - TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  let purged = 0;
  db.withTransactionSync(() => {
    const result = db.runSync(
      "DELETE FROM transactions WHERE deleted_at IS NOT NULL AND deleted_at <= ?",
      cutoff,
    );
    purged = result.changes;
    if (purged > 0) pruneCardPurchases(db);
  });
  return purged;
}

/** Busca todas as ocorrências de uma série recorrente/parcelada, em ordem cronológica. */
export async function getTransactionsByGroupId(
  groupId: string,
): Promise<TransactionRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<TransactionRow>(
    "SELECT * FROM transactions WHERE recurrence_group_id = ? AND deleted_at IS NULL ORDER BY id ASC",
    groupId,
  );
}

/** Manda todas as ocorrências de uma série recorrente/parcelada para a Lixeira. */
export async function deleteTransactionsByGroupId(groupId: string): Promise<number[]> {
  return moveToTrash("recurrence_group_id = ?", groupId);
}

/**
 * Manda para a Lixeira uma ocorrência e todas as seguintes da mesma série ("esta e as
 * futuras"). Como as ocorrências são inseridas em ordem cronológica dentro
 * da mesma transação, o id crescente já reflete a ordem da série.
 */
export async function deleteTransactionsFromIdInGroup(groupId: string, fromId: number): Promise<number[]> {
  return moveToTrash("recurrence_group_id = ? AND id >= ?", groupId, fromId);
}

/**
 * Cria uma transação recorrente: gera a ocorrência atual + as próximas
 * `monthsAhead - 1`, mesmo dia todo mês (ajustado quando o mês de destino
 * não tem esse dia), todas com o mesmo valor e categoria.
 */
export async function createRecurringTransactions(
  data: TransactionInput,
  monthsAhead: number,
): Promise<void> {
  const db = await getDatabase();
  const groupId = generateRecurrenceGroupId();
  const totalMonths = Math.max(MIN_RECURRING_MONTHS, monthsAhead);

  db.withTransactionSync(() => {
    for (let i = 0; i < totalMonths; i++) {
      const date = i === 0 ? data.date : addMonthsToDateString(data.date, i);
      db.runSync(
        "INSERT INTO transactions (amount, date, description, type, category_id, recurrence_group_id, recurrence_type, account, paid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        data.amount,
        date,
        data.description,
        data.type,
        data.category,
        groupId,
        "recurring",
        resolveAccount(data.account),
        paidInSeries(data, i, date),
      );
    }
  });
}

/** Grava várias transações de uma vez (importação de backup ou extrato), numa única transação do banco. */
export async function importTransactions(
  rows: TransactionInput[],
): Promise<void> {
  const db = await getDatabase();
  db.withTransactionSync(() => {
    for (const row of rows) {
      db.runSync(
        "INSERT INTO transactions (amount, date, description, type, category_id, account, paid) VALUES (?, ?, ?, ?, ?, ?, ?)",
        row.amount,
        row.date,
        row.description,
        row.type,
        row.category,
        resolveAccount(row.account),
        resolvePaid(row.paid, row.date),
      );
    }
  });
}

/**
 * Cria uma transação recorrente num dia fixo do mês, a partir do mês atual
 * (usado no onboarding, onde o usuário informa só o "dia do mês").
 */
export async function createRecurringOnDay(
  data: Omit<TransactionInput, "date">,
  dayOfMonth: number,
  months: number,
): Promise<void> {
  const db = await getDatabase();
  const groupId = generateRecurrenceGroupId();
  const dates = getMonthlyDates(
    dayOfMonth,
    Math.max(MIN_RECURRING_MONTHS, months),
  );

  db.withTransactionSync(() => {
    for (const date of dates) {
      db.runSync(
        "INSERT INTO transactions (amount, date, description, type, category_id, recurrence_group_id, recurrence_type, account, paid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        data.amount,
        date,
        data.description,
        data.type,
        data.category,
        groupId,
        "recurring",
        resolveAccount(data.account),
        resolvePaid(data.paid, date),
      );
    }
  });
}

/**
 * Cria as parcelas que ainda faltam de uma compra parcelada já em
 * andamento. `data.amount` é o valor de CADA parcela e `data.date` a data da
 * próxima parcela (a de número `startNumber`, de `total`).
 */
export async function createRemainingInstallments(
  data: TransactionInput,
  startNumber: number,
  total: number,
): Promise<void> {
  const db = await getDatabase();
  const groupId = generateRecurrenceGroupId();
  const plan = planRemainingInstallments(
    data.description,
    startNumber,
    total,
    data.date,
  );

  db.withTransactionSync(() => {
    for (const item of plan) {
      db.runSync(
        "INSERT INTO transactions (amount, date, description, type, category_id, recurrence_group_id, recurrence_type, installment_number, installment_total, account, paid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        data.amount,
        item.date,
        item.description,
        data.type,
        data.category,
        groupId,
        "installment",
        item.number,
        total,
        resolveAccount(data.account),
        resolvePaid(data.paid, item.date),
      );
    }
  });
}

/**
 * Cria uma compra parcelada: divide `data.amount` (valor total da compra)
 * em `installmentCount` parcelas, uma por mês, com a descrição marcada
 * "(k/N)" pra identificar cada parcela na listagem.
 */
export async function createInstallmentTransactions(
  data: TransactionInput,
  installmentCount: number,
): Promise<void> {
  const db = await getDatabase();
  const groupId = generateRecurrenceGroupId();
  const amounts = splitAmountIntoInstallments(data.amount, installmentCount);

  db.withTransactionSync(() => {
    for (let i = 0; i < installmentCount; i++) {
      const date = i === 0 ? data.date : addMonthsToDateString(data.date, i);
      const description = `${data.description} (${i + 1}/${installmentCount})`;
      db.runSync(
        "INSERT INTO transactions (amount, date, description, type, category_id, recurrence_group_id, recurrence_type, installment_number, installment_total, account, paid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        amounts[i],
        date,
        description,
        data.type,
        data.category,
        groupId,
        "installment",
        i + 1,
        installmentCount,
        resolveAccount(data.account),
        paidInSeries(data, i, date),
      );
    }
  });
}
