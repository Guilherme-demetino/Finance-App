import type { TransactionInput } from "../database/transactions";
import { planSeriesEdit } from "./seriesEdit";

const row = (id: number, date: string, over = {}) => ({
  id, date, amount: 100, description: "Aluguel", type: "expense" as const, category_id: "Moradia", account: "Carteira",
  installment_number: null, installment_total: null, ...over,
});
const same: TransactionInput = { amount: 100, date: "31/01/2027", description: "Aluguel", type: "expense", category: "Moradia", account: "Carteira", paid: true };
const rows = [row(1, "31/01/2027"), row(2, "28/02/2027", { amount: 130 }), row(3, "31/03/2027")];

describe("editar esta e as próximas", () => {
  it("nas próximas muda só o que mudou na editada; a marca de paga não vai junto", () => {
    const plan = planSeriesEdit(rows, { ...same, category: "Casa" });
    expect(plan.map((item) => [item.data.amount, item.data.category, item.data.date, item.data.paid])).toEqual([
      [100, "Casa", "31/01/2027", true],
      [130, "Casa", "28/02/2027", undefined],
      [100, "Casa", "31/03/2027", undefined],
    ]);
  });

  it("data nova desloca todas, com o último dia nos meses curtos e a virada do ano", () => {
    expect(planSeriesEdit(rows, { ...same, date: "30/01/2027" }).map((item) => item.data.date)).toEqual(["30/01/2027", "28/02/2027", "30/03/2027"]);
    expect(planSeriesEdit(rows, { ...same, date: "05/12/2026" }).map((item) => item.data.date)).toEqual(["05/12/2026", "05/01/2027", "05/02/2027"]);
  });

  it("nas parcelas, cada uma mantém o seu número, mesmo que ele seja apagado do título", () => {
    const parcels = [2, 3].map((n) => row(n, `10/0${n}/2027`, { description: `Note (${n}/3)`, installment_number: n, installment_total: 3 }));
    const edit = (description: string) => planSeriesEdit(parcels, { ...same, date: "10/02/2027", description }).map((item) => item.data.description);
    expect(edit("Notebook (2/3)")).toEqual(["Notebook (2/3)", "Notebook (3/3)"]);
    expect(edit("Notebook")).toEqual(["Notebook (2/3)", "Notebook (3/3)"]);
  });
});
