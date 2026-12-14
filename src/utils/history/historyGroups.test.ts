import type { DisplayTransaction } from "../../types";
import { dayLabel, groupByDay } from "./historyGroups";

const today = new Date(2026, 11, 13); // domingo, 13/12/2026

function tx(id: string, date: string, amount: number, type: "income" | "expense", extra: Partial<DisplayTransaction> = {}): DisplayTransaction {
  return { id, description: `T${id}`, amount, type, date, color: "#000", icon: "cart-outline", ...extra };
}

describe("dayLabel", () => {
  it("hoje e ontem pelo nome", () => {
    expect(dayLabel("13/12/2026", today)).toBe("Hoje");
    expect(dayLabel("12/12/2026", today)).toBe("Ontem");
  });

  it("outros dias com dia da semana e mês por extenso", () => {
    expect(dayLabel("11/12/2026", today)).toBe("Sex, 11 de dezembro");
    expect(dayLabel("01/03/2026", today)).toBe("Dom, 1 de março");
  });

  it("em outro ano, mostra o ano", () => {
    expect(dayLabel("11/12/2025", today)).toBe("Qui, 11 de dezembro de 2025");
  });

  it("ontem atravessando a virada do mês", () => {
    expect(dayLabel("30/11/2026", new Date(2026, 11, 1))).toBe("Ontem");
  });
});

describe("groupByDay", () => {
  it("agrupa na ordem em que os dias aparecem, sem reordenar dentro do dia", () => {
    const groups = groupByDay(
      [tx("3", "13/12/2026", 10, "expense"), tx("2", "12/12/2026", 5, "expense"), tx("1", "13/12/2026", 20, "expense")],
      today,
    );
    expect(groups.map((g) => g.label)).toEqual(["Hoje", "Ontem"]);
    expect(groups[0].items.map((i) => i.id)).toEqual(["3", "1"]);
  });

  it("o total do dia é entradas menos saídas, sem contar transferências", () => {
    const [day] = groupByDay(
      [
        tx("1", "13/12/2026", 6500, "income"),
        tx("2", "13/12/2026", 118.9, "expense"),
        tx("3", "13/12/2026", 0.1, "expense"),
        tx("4", "13/12/2026", 1000, "expense", { transferGroupId: "t1" }),
        tx("5", "13/12/2026", 1000, "income", { transferGroupId: "t1" }),
      ],
      today,
    );
    expect(day.total).toBe(6381);
    expect(day.items).toHaveLength(5);
  });

  it("lista vazia não tem dias", () => {
    expect(groupByDay([], today)).toEqual([]);
  });
});
