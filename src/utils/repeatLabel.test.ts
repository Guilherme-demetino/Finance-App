import { repeatLabel, saveLabel } from "./repeatLabel";

const once = { isRecurring: false, recurringMonths: 12, installmentCount: 1 };

it("uma vez só não tem rótulo, e o botão mostra o valor", () => {
  expect(repeatLabel(once, 100)).toBeNull();
  expect(saveLabel(once, 100)).toBe("Salvar R$ 100,00");
});

it("parcelado mostra o valor da parcela que vai ser gravada", () => {
  const choice = { ...once, installmentCount: 3 };
  expect(repeatLabel(choice, 0)).toBe("3x");
  expect(repeatLabel(choice, 1200)).toBe("3x de R$ 400,00");
  // R$ 0,02 de sobra vão para a última.
  expect(saveLabel(choice, 100.01)).toBe("Salvar 3x de R$ 33,33");
});

it("todo mês mostra por quantos meses", () => {
  const choice = { ...once, isRecurring: true };
  expect(repeatLabel(choice, 50)).toBe("Todo mês, por 12 meses");
  expect(saveLabel(choice, 50)).toBe("Salvar R$ 50,00 por 12 meses");
});
