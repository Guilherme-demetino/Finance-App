import { getDatabase } from "./sqlite";
import type { BudgetRow, CategoryBudgetRow } from "../types";

/**
 * Metas por categoria de um mês/ano: as definidas nesse mês, mais as que repetem de meses anteriores.
 *
 * Para uma categoria sem meta própria neste mês, olha a meta marcada para repetir mais recente de um mês anterior (a
 * mais recente vale até outra tomar o lugar). Um valor específico de um mês (sem marcar "repetir") não interrompe
 * essa herança: ele só vale naquele mês, e os seguintes continuam herdando a meta que repete de antes dele.
 */
export async function getCategoryBudgets(
  month: string,
  year: string,
): Promise<CategoryBudgetRow[]> {
  const db = await getDatabase();
  const exact = await db.getAllAsync<CategoryBudgetRow>(
    "SELECT * FROM category_budgets WHERE month = ? AND year = ?",
    month,
    year,
  );
  const covered = new Set(exact.map((row) => row.category.trim().toLowerCase()));

  const candidates = await db.getAllAsync<CategoryBudgetRow>(
    "SELECT * FROM category_budgets WHERE repeat_monthly = 1 AND (year < ? OR (year = ? AND month < ?)) ORDER BY year DESC, month DESC, id DESC",
    year,
    year,
    month,
  );
  const inherited: CategoryBudgetRow[] = [];
  const seen = new Set<string>();
  for (const row of candidates) {
    const key = row.category.trim().toLowerCase();
    if (covered.has(key) || seen.has(key)) continue;
    seen.add(key);
    inherited.push({ ...row, month, year });
  }

  return [...exact, ...inherited];
}

/**
 * Define (cria ou substitui) a meta de uma categoria num mês/ano específico. `repeat` marca se ela vale também nos
 * meses seguintes, até ser mudada ou removida.
 */
export async function setCategoryBudget(
  category: string,
  month: string,
  year: string,
  amount: number,
  repeat: boolean,
): Promise<void> {
  const db = await getDatabase();
  db.runSync(
    "INSERT OR REPLACE INTO category_budgets (category, month, year, amount, repeat_monthly) VALUES (?, ?, ?, ?, ?)",
    category,
    month,
    year,
    amount,
    repeat ? 1 : 0,
  );
}

/**
 * Tira a meta de uma categoria num mês/ano (a categoria e os gastos continuam). Compara sem diferenciar maiúsculas
 * nem espaços, como a leitura das metas faz.
 *
 * Também para a repetição por completo (não só deste mês em diante): a meta é um valor só, guardado uma vez, e a
 * herança sempre lê o estado atual dela — sem repetir mais, meses que antes herdavam essa meta (inclusive os já
 * passados, se forem consultados de novo depois) deixam de mostrá-la.
 */
export async function removeCategoryBudget(
  category: string,
  month: string,
  year: string,
): Promise<void> {
  const db = await getDatabase();
  const key = category.trim().toLowerCase();
  db.withTransactionSync(() => {
    db.runSync(
      "DELETE FROM category_budgets WHERE LOWER(TRIM(category)) = ? AND month = ? AND year = ?",
      key,
      month,
      year,
    );
    db.runSync(
      "UPDATE category_budgets SET repeat_monthly = 0 WHERE LOWER(TRIM(category)) = ? AND repeat_monthly = 1 AND (year < ? OR (year = ? AND month <= ?))",
      key,
      year,
      year,
      month,
    );
  });
}

type Db = Awaited<ReturnType<typeof getDatabase>>;

const sameCategory = "LOWER(TRIM(category)) = ?";
const keyOf = (category: string) => category.trim().toLowerCase();

function insertRow(db: Db, row: Omit<CategoryBudgetRow, "id">): void {
  db.runSync(
    "INSERT INTO category_budgets (category, month, year, amount, repeat_monthly) VALUES (?, ?, ?, ?, ?)",
    row.category,
    row.month,
    row.year,
    row.amount,
    row.repeat_monthly,
  );
}

/** Troca a meta só neste mês. Se a deste mês era a que repetia, a repetição passa a sair do mês seguinte, com o valor de antes. */
function setOnlyThisMonth(db: Db, category: string, month: string, year: string, amount: number): void {
  const rowsOf = (m: string, y: string) =>
    db.getAllSync<CategoryBudgetRow>(`SELECT * FROM category_budgets WHERE ${sameCategory} AND month = ? AND year = ?`, keyOf(category), m, y);
  const repeating = rowsOf(month, year).find((row) => row.repeat_monthly === 1);

  if (repeating) {
    let next = Number(year) * 12 + Number(month); // o mês seguinte, contado do zero
    for (;;) {
      const nextMonth = String((next % 12) + 1).padStart(2, "0");
      const nextYear = String(Math.floor(next / 12));
      const rows = rowsOf(nextMonth, nextYear);
      if (rows.length === 0) {
        insertRow(db, { ...repeating, month: nextMonth, year: nextYear });
        break;
      }
      if (rows.some((row) => row.repeat_monthly === 1)) break; // já tem outra meta que repete dali em diante
      next++;
    }
  }

  db.runSync(`DELETE FROM category_budgets WHERE ${sameCategory} AND month = ? AND year = ?`, keyOf(category), month, year);
  insertRow(db, { category, month, year, amount, repeat_monthly: 0 });
}

/**
 * Muda a meta de várias categorias só no mês dado (os seguintes continuam como estavam), tudo ou nada.
 * Com `total`, define também o orçamento do mês, junto. Devolve como desfazer: volta tudo ao que era antes.
 */
export async function setGoalsForMonthOnly(
  goals: { category: string; amount: number }[],
  month: string,
  year: string,
  total?: number,
): Promise<() => Promise<void>> {
  const db = await getDatabase();
  const setTotal = (amount: number) =>
    db.runSync("INSERT OR REPLACE INTO budgets (month, year, amount) VALUES (?, ?, ?)", month, year, amount);
  const totalBefore = db.getAllSync<BudgetRow>("SELECT * FROM budgets WHERE month = ? AND year = ?", month, year)[0];
  const before = goals.map(({ category }) =>
    db.getAllSync<CategoryBudgetRow>(`SELECT * FROM category_budgets WHERE ${sameCategory}`, keyOf(category)),
  );
  db.withTransactionSync(() => {
    goals.forEach(({ category, amount }) => setOnlyThisMonth(db, category, month, year, amount));
    if (total !== undefined) setTotal(total);
  });
  return async () => {
    db.withTransactionSync(() => {
      goals.forEach(({ category }, index) => {
        db.runSync(`DELETE FROM category_budgets WHERE ${sameCategory}`, keyOf(category));
        before[index].forEach((row) => insertRow(db, row));
      });
      if (total === undefined) return;
      if (totalBefore) setTotal(totalBefore.amount);
      else db.runSync("DELETE FROM budgets WHERE month = ? AND year = ?", month, year);
    });
  };
}
