import type { TransactionRow } from "../types";
import type { TransactionInput } from "../database/transactions";
import { addMonthsToDateString, monthsBetween } from "./dates";
import { withoutInstallmentMark } from "./installments";

type SeriesRow = Pick<
  TransactionRow,
  "id" | "amount" | "date" | "description" | "type" | "category_id" | "account" | "installment_number" | "installment_total"
>;

/** O título com o "(k/N)" da própria parcela; numa recorrente, só o título. */
function titleFor(row: SeriesRow, title: string): string {
  return row.installment_number && row.installment_total ? `${title} (${row.installment_number}/${row.installment_total})` : title;
}

/**
 * O que gravar em "esta e as próximas". `rows[0]` é a ocorrência editada, como está no banco; as outras vêm depois dela.
 *
 * Nas próximas entra só o que mudou na editada: trocar a categoria não apaga o valor diferente que um mês já tinha.
 * Data nova desloca cada uma a partir da editada, mantendo a distância em meses. A marca de paga é só da editada.
 */
export function planSeriesEdit(rows: SeriesRow[], data: TransactionInput): { id: number; data: TransactionInput }[] {
  const [edited, ...following] = rows;
  if (!edited) return [];
  const title = withoutInstallmentMark(data.description) || data.description;
  const renamed = title !== withoutInstallmentMark(edited.description);
  const account = data.account ?? edited.account;

  return [
    { id: edited.id, data: { ...data, description: titleFor(edited, title) } },
    ...following.map((row) => ({
      id: row.id,
      data: {
        amount: data.amount === edited.amount ? row.amount : data.amount,
        date: data.date === edited.date ? row.date : addMonthsToDateString(data.date, monthsBetween(edited.date, row.date)),
        description: renamed ? titleFor(row, title) : row.description,
        type: data.type === edited.type ? row.type : data.type,
        category: data.category === edited.category_id ? row.category_id : data.category,
        account: account === edited.account ? row.account : account,
      },
    })),
  ];
}
