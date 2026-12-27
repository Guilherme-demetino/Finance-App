import { suggestTitles, type TitleHistoryRow } from "./titleSuggestions";

const row = (description: string, over: Partial<TitleHistoryRow> = {}): TitleHistoryRow => ({
  description,
  type: "expense",
  category_id: "Alimentação",
  account: "Carteira",
  ...over,
});
const titles = (history: TitleHistoryRow[], typed: string) => suggestTitles(history, typed).map((item) => item.title);

describe("sugestões pelo título", () => {
  it("acha pelo começo de qualquer palavra, sem ligar para acento e maiúscula", () => {
    const history = [row("Pão de Açúcar"), row("Mercado Extra"), row("Supermercado")];
    expect(titles(history, "acucar")).toEqual(["Pão de Açúcar"]);
    expect(titles(history, "MERC")).toEqual(["Mercado Extra"]);
  });

  it("com uma letra só, ou nada parecido, não sugere", () => {
    expect(titles([row("Uber")], "U")).toEqual([]);
    expect(titles([row("Uber")], "  ")).toEqual([]);
    expect(titles([row("Uber")], "ifood")).toEqual([]);
  });

  it("título repetido aparece uma vez, com a categoria do mais novo; no máximo três", () => {
    const history = [row("uber", { category_id: "Lazer" }), row("Uber", { category_id: "Transporte" }), row("Uber Eats"), row("Uber Flash"), row("Uber Moto")];
    const found = suggestTitles(history, "uber");
    expect(found.map((item) => item.title)).toEqual(["uber", "Uber Eats", "Uber Flash"]);
    expect(found[0].category).toBe("Lazer");
  });

  it("as parcelas viram um título só, sem o número", () => {
    expect(titles([row("Notebook (3/3)"), row("Notebook (2/3)"), row("Notebook (1/3)")], "note")).toEqual(["Notebook"]);
  });
});
