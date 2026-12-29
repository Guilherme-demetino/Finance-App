import { buildMonthPlan, monthToPlan, planAmounts } from "./monthPlan";

const target = { month: "01", year: "2027", name: "Janeiro", daysUntil: 4 };
const spent = (category_id: string, amount: number) => ({ category_id, amount });
const base: Parameters<typeof buildMonthPlan>[0] = {
  target,
  lastName: "Dezembro",
  categories: ["Mercado", "Lazer", "Moradia", "Saúde", "Roupas", "Pets", "Viagem"].map((name) => ({ name, color: "" })),
  lastGoals: [],
  targetGoals: [],
  lastBudget: null,
  expenses: [[], [], []],
  incomes: [[], [], []],
};

describe("monthToPlan", () => {
  it("nos últimos 5 dias é o mês seguinte, também na virada do ano", () => {
    expect(monthToPlan({ day: "26", month: "12", year: "2026" })).toEqual({ month: "12", year: "2026", name: "Dezembro", daysUntil: 0 });
    expect(monthToPlan({ day: "27", month: "12", year: "2026" })).toEqual({ month: "01", year: "2027", name: "Janeiro", daysUntil: 5 });
    expect(monthToPlan({ day: "31", month: "12", year: "2026" })).toMatchObject({ name: "Janeiro", daysUntil: 1 });
    expect(monthToPlan({ day: "01", month: "01", year: "2027" })).toMatchObject({ name: "Janeiro", daysUntil: 0 });
    expect(monthToPlan({ day: "24", month: "02", year: "2027" })).toMatchObject({ name: "Março", daysUntil: 5 });
  });
});

describe("buildMonthPlan", () => {
  it("sem gastos nem orçamento anterior não há o que oferecer", () => {
    expect(buildMonthPlan(base)).toBeNull();
    // Uma meta criada no próprio mês não é "repetir o anterior".
    expect(buildMonthPlan({ ...base, targetGoals: [{ category: "Lazer", amount: 100 }] })).toBeNull();
  });

  it("linhas = categorias com meta; o resto vai para a reserva, e meses vazios não puxam a média", () => {
    const plan = buildMonthPlan({
      ...base,
      lastGoals: [{ category: "mercado ", amount: 1500 }],
      lastBudget: 2000,
      expenses: [[spent("Mercado", 1400), spent("Lazer", 300)], [spent("Mercado", 1000), spent("", 100)], []],
      incomes: [[spent("Salário", 5000)], [spent("Salário", 6000)], []],
    })!;
    expect(plan.rows).toEqual([{ category: "Mercado", color: "", last: 1500, current: null, average: 1200 }]);
    expect(plan.reserve).toEqual({ average: 200, last: 500 });
    expect(plan.income).toBe(5500);
    expect(plan.sources).toEqual(["average", "last"]);
    expect(planAmounts(plan, "average")).toEqual([1200]);
    expect(planAmounts(plan, "last")).toEqual([1500]);
  });

  it("a meta que o mês já tem entra como está ao repetir o anterior", () => {
    const plan = buildMonthPlan({ ...base, lastBudget: 1000, targetGoals: [{ category: "Lazer", amount: 300 }] })!;
    expect(plan.rows[0]).toMatchObject({ last: null, current: 300 });
    expect(planAmounts(plan, "last")).toEqual([300]);
    expect(plan.reserve.last).toBe(700);
  });

  it("metas que passam do orçamento anterior não deixam a reserva negativa", () => {
    const plan = buildMonthPlan({ ...base, lastBudget: 100, lastGoals: [{ category: "Lazer", amount: 300 }] })!;
    expect(plan.reserve.last).toBe(0);
    expect(plan.sources).toEqual(["last"]);
  });

  it("sem nenhuma meta, sugere as 5 categorias que mais pesam", () => {
    const expenses = [base.categories.map(({ name }, index) => spent(name, (index + 1) * 10)), [], []];
    const plan = buildMonthPlan({ ...base, expenses })!;
    expect(plan.rows.map((row) => row.category)).toEqual(["Viagem", "Pets", "Roupas", "Saúde", "Moradia"]);
    expect(plan.reserve.average).toBe(30);
  });
});
