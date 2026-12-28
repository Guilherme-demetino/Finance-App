import type { TransactionRow } from "../types";
import { buildAttention } from "./attention";
import type { AppAlert } from "./budget/alerts";

const TODAY = new Date(2026, 11, 28);
const row = (id: number, date: string, over: Partial<TransactionRow> = {}): TransactionRow => ({
  id,
  amount: 10,
  date,
  description: `Conta ${id}`,
  type: "expense",
  category_id: "Casa",
  account: "Conta principal",
  paid: 0,
  ...over,
});
const alert = (id: string, level: AppAlert["level"]): AppAlert => ({ id, level, title: id, detail: "", screen: "budget" });
const ids = (rows: TransactionRow[], alerts: AppAlert[] = []) => buildAttention(rows, alerts, TODAY).map((item) => item.id);

describe("buildAttention", () => {
  it("traz as atrasadas de qualquer mês e as de hoje, da mais antiga para a mais nova", () => {
    expect(ids([row(1, "28/12/2026"), row(2, "05/12/2026"), row(3, "28/11/2026"), row(4, "29/12/2026")])).toEqual([
      "bill-3",
      "bill-2",
      "bill-1",
    ]);
  });

  it("deixa de fora o que já foi pago", () => {
    expect(ids([row(1, "05/12/2026", { paid: 1 })])).toEqual([]);
  });

  it("o que passou do prazo ou estourou vem antes do que ainda dá tempo", () => {
    expect(
      ids([row(1, "28/12/2026"), row(2, "05/12/2026")], [alert("mercado", "warning"), alert("fatura", "danger")]),
    ).toEqual(["bill-2", "fatura", "bill-1", "mercado"]);
  });
});
