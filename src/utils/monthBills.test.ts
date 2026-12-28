import type { TransactionRow } from "../types";
import {
  buildBillsCalendar,
  describeBill,
  describeDay,
  filterBills,
  groupBillsByDay,
  isPaid,
  summarizeBills,
  toMonthBills,
} from "./monthBills";
import { shiftMonth } from "./dates";

const TODAY = new Date(2026, 11, 23, 15, 30);

let nextId = 1;
const row = (over: Partial<TransactionRow> = {}): TransactionRow => ({
  id: nextId++,
  amount: 100,
  date: "10/12/2026",
  description: "Conta",
  type: "expense",
  category_id: "Casa",
  paid: 0,
  ...over,
});
const bill = (over: Partial<TransactionRow> = {}) => toMonthBills([row(over)], TODAY)[0];
const describe1 = (over: Partial<TransactionRow>) => describeBill(bill(over), TODAY);

describe("toMonthBills", () => {
  it("ordena por dia e deixa de fora transferência e compra no cartão", () => {
    const bills = toMonthBills(
      [
        row({ description: "Luz", date: "18/12/2026" }),
        row({ description: "Aluguel", date: "05/12/2026" }),
        row({ description: "Transferência", transfer_group_id: "t1" }),
        row({ description: "Compra no cartão", is_card_purchase: 1 }),
      ],
      TODAY,
    );
    expect(bills.map((b) => b.name)).toEqual(["Aluguel", "Luz"]);
  });

  it("linha sem a marca vale pela data", () => {
    expect(isPaid({ paid: null, date: "23/12/2026" }, TODAY)).toBe(true);
    expect(isPaid({ paid: null, date: "24/12/2026" }, TODAY)).toBe(false);
    expect(isPaid({ paid: 0, date: "01/12/2026" }, TODAY)).toBe(false);
  });
});

describe("describeBill", () => {
  it("despesa", () => {
    expect(describe1({ paid: 1 })).toBe("Pago · Casa");
    expect(describe1({ date: "18/12/2026" })).toBe("Atrasada há 5 dias");
    expect(describe1({ date: "22/12/2026" })).toBe("Atrasada há 1 dia");
    expect(describe1({ date: "23/12/2026" })).toBe("Vence hoje");
    expect(describe1({ date: "26/12/2026" })).toBe("Vence em 3 dias · Casa");
  });

  it("receita", () => {
    const income = { type: "income" as const, category_id: "Trabalho" };
    expect(describe1({ ...income, paid: 1 })).toBe("Recebido · Trabalho");
    expect(describe1({ ...income, date: "18/12/2026" })).toBe("Não entrou · era dia 18");
    expect(describe1({ ...income, date: "18/11/2026" })).toBe("Não entrou · era 18/11");
    expect(describe1({ ...income, date: "23/12/2026" })).toBe("Entra hoje");
    expect(describe1({ ...income, date: "24/12/2026" })).toBe("Entra em 1 dia · Trabalho");
  });
});

describe("resumo, filtro e grupos", () => {
  const bills = toMonthBills(
    [
      row({ type: "income", amount: 4800, date: "05/12/2026", paid: 1 }),
      row({ type: "income", amount: 900, date: "28/12/2026" }),
      row({ amount: 1500.1, date: "05/12/2026", paid: 1 }),
      row({ amount: 0.2, date: "18/12/2026" }),
      row({ amount: 99.9, date: "23/12/2026" }),
    ],
    TODAY,
  );

  it("separa o que já foi do que falta", () => {
    expect(summarizeBills(bills, TODAY)).toEqual({
      received: 4800,
      toReceive: 900,
      paid: 1500.1,
      toPay: 100.1,
      balanceNow: 3299.9,
      forecast: 4099.8,
      lateCount: 1,
      pendingCount: 3,
    });
  });

  it("mês vazio soma zero, sem '-0'", () => {
    const empty = summarizeBills([], TODAY);
    expect(Object.is(empty.balanceNow, 0)).toBe(true);
    expect(Object.is(empty.forecast, 0)).toBe(true);
  });

  it("filtra pendentes e concluídas", () => {
    expect(filterBills(bills, "all")).toHaveLength(5);
    expect(filterBills(bills, "pending")).toHaveLength(3);
    expect(filterBills(bills, "done")).toHaveLength(2);
  });

  it("junta por dia e destaca hoje", () => {
    const groups = groupBillsByDay(bills, TODAY);
    expect(groups.map((g) => [g.label, g.bills.length])).toEqual([
      ["05/12 · sáb", 2],
      ["18/12 · sex", 1],
      ["Hoje · 23/12", 1],
      ["28/12 · seg", 1],
    ]);
  });
});

describe("calendário", () => {
  it("começa no dia da semana certo, em semanas de 7, e marca hoje e atrasadas", () => {
    const weeks = buildBillsCalendar(toMonthBills([row({ date: "18/12/2026" })], TODAY), "12", "2026", TODAY);
    // 1º de dezembro de 2026 é terça.
    expect(weeks[0].slice(0, 3).map((cell) => cell?.day ?? null)).toEqual([null, null, 1]);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    const days = weeks.flat().filter((cell) => cell !== null);
    expect(days).toHaveLength(31);
    expect(days.filter((cell) => cell.isToday).map((cell) => cell.day)).toEqual([23]);
    expect(days.filter((cell) => cell.hasLate).map((cell) => cell.day)).toEqual([18]);
  });

  it("fevereiro bissexto tem 29 dias", () => {
    expect(buildBillsCalendar([], "02", "2028", TODAY).flat().filter(Boolean)).toHaveLength(29);
  });

  it("título do dia", () => {
    expect(describeDay(23, "12", "2026", TODAY)).toBe("Hoje · 23 de dezembro, quarta");
    expect(describeDay(1, "03", "2026", TODAY)).toBe("1 de março, domingo");
  });
});

describe("shiftMonth", () => {
  const years = ["2026", "2027"];
  it("vira o ano nos dois sentidos e para no fim da lista de anos", () => {
    expect(shiftMonth("Dezembro", "2026", 1, years)).toEqual({ month: "Janeiro", year: "2027" });
    expect(shiftMonth("Janeiro", "2027", -1, years)).toEqual({ month: "Dezembro", year: "2026" });
    expect(shiftMonth("Janeiro", "2026", -1, years)).toBeNull();
    expect(shiftMonth("Dezembro", "2027", 1, years)).toBeNull();
  });
});
