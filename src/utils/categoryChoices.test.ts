import { categoryNames, customCategory, topCategories, type CategoryUsageRow } from "./categoryChoices";

const row = (name: string, type: "income" | "expense") => ({ id: 1, name, type, color: "" });
const used = (...names: string[]): CategoryUsageRow[] => names.map((category_id) => ({ type: "expense", category_id }));

it("as padrão do tipo vêm antes das criadas, sem repetir", () => {
  const names = categoryNames("expense", [row("Mercado ", "expense"), row("Bônus", "income"), row("Lazer", "expense")]);
  expect(names).toEqual(["Alimentação", "Transporte", "Lazer", "Moradia", "Saúde", "Pix", "Mercado"]);
  expect(categoryNames("income", [row("Bônus", "income")])).toContain("Bônus");
});

it("só a criada pela pessoa, e no tipo certo, pode ser apagada", () => {
  const rows = [row("Mercado", "expense"), row("Lazer", "expense")];
  expect(customCategory("expense", "Mercado", rows)).toBe(rows[0]);
  expect(customCategory("income", "Mercado", rows)).toBeNull();
  expect(customCategory("expense", "Lazer", rows)).toBeNull();
});

describe("categorias em destaque", () => {
  const names = ["Alimentação", "Transporte", "Lazer", "Moradia", "Saúde", "Mercado"];

  it("as mais usadas primeiro; apagada ou de outro tipo não entra, e as padrão completam", () => {
    const usage: CategoryUsageRow[] = [{ type: "income", category_id: "Lazer" }, ...used("Mercado", "Apagada", "Saúde")];
    expect(topCategories("expense", usage, names, "")).toEqual(["Mercado", "Saúde", "Alimentação", "Transporte", "Lazer"]);
  });

  it("a escolhida em Outras entra no lugar da última", () => {
    expect(topCategories("expense", [], names, "Mercado")).toEqual(["Alimentação", "Transporte", "Lazer", "Moradia", "Mercado"]);
    expect(topCategories("expense", [], names, "Lazer")).toEqual(names.slice(0, 5));
  });
});
