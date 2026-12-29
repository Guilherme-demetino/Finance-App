import {
  formatChange,
  formatCompactCurrency,
  formatCurrency,
  formatShare,
  splitCurrency,
  formatCurrencyInput,
  parseCurrencyInput,
  pressAmountKey,
  splitAmountIntoInstallments,
} from "./currency";

describe("formatCurrency", () => {
  it("formata valores positivos com separador de milhar e duas casas", () => {
    expect(formatCurrency(1234.5)).toBe("R$ 1.234,50");
  });

  it("formata valores grandes com múltiplos separadores de milhar", () => {
    expect(formatCurrency(1234567.89)).toBe("R$ 1.234.567,89");
  });

  it("formata zero sem sinal", () => {
    expect(formatCurrency(0)).toBe("R$ 0,00");
  });

  it("usa '- R$' (não 'R$ -') para valores negativos", () => {
    expect(formatCurrency(-1234.56)).toBe("- R$ 1.234,56");
  });

  it("força o sinal de '+' quando pedido, mesmo em valor positivo", () => {
    expect(formatCurrency(500, { forceSign: "+" })).toBe("+ R$ 500,00");
  });

  it("força o sinal de '-' quando pedido, mesmo em valor positivo", () => {
    expect(formatCurrency(500, { forceSign: "-" })).toBe("- R$ 500,00");
  });

  it("nunca mostra mais de duas casas decimais (evita resíduo de ponto flutuante)", () => {
    expect(formatCurrency(19.999999997)).toBe("R$ 20,00");
  });

  it("trata valores não finitos (NaN/Infinity) como zero em vez de quebrar", () => {
    expect(formatCurrency(NaN)).toBe("R$ 0,00");
    expect(formatCurrency(Infinity)).toBe("R$ 0,00");
  });
});

describe("formatCurrencyInput", () => {
  it("retorna string vazia quando não há dígitos", () => {
    expect(formatCurrencyInput("")).toBe("");
    expect(formatCurrencyInput("abc")).toBe("");
  });

  it("interpreta os dígitos digitados como centavos", () => {
    expect(formatCurrencyInput("150")).toBe("1,50");
  });

  it("preenche com zero à esquerda quando faltam centavos", () => {
    expect(formatCurrencyInput("5")).toBe("0,05");
  });

  it("adiciona separador de milhar para valores grandes", () => {
    expect(formatCurrencyInput("123456789")).toBe("1.234.567,89");
  });

  it("ignora caracteres não numéricos já presentes no valor", () => {
    expect(formatCurrencyInput("R$ 1.500")).toBe("15,00");
  });
});

describe("splitAmountIntoInstallments", () => {
  it("divide igualmente quando o total é múltiplo do número de parcelas", () => {
    expect(splitAmountIntoInstallments(300, 3)).toEqual([100, 100, 100]);
  });

  it("joga o resto do arredondamento pra última parcela", () => {
    const parcelas = splitAmountIntoInstallments(100, 3);
    expect(parcelas).toEqual([33.33, 33.33, 33.34]);
    // a soma tem que bater exatamente com o total, sem perder centavo
    const soma = parcelas.reduce((acc, v) => acc + v, 0);
    expect(Math.round(soma * 100)).toBe(10000);
  });

  it("retorna o valor cheio numa lista de 1 elemento quando count <= 1", () => {
    expect(splitAmountIntoInstallments(150, 1)).toEqual([150]);
    expect(splitAmountIntoInstallments(150, 0)).toEqual([150]);
  });
});

describe("parseCurrencyInput", () => {
  it("lê o valor como o campo mostra: milhar com ponto, centavos com vírgula", () => {
    expect(parseCurrencyInput("1.250,50")).toBe(1250.5);
    expect(parseCurrencyInput("0,99")).toBe(0.99);
    expect(parseCurrencyInput("150")).toBe(150);
    expect(parseCurrencyInput("  20,00  ")).toBe(20);
  });

  it("vazio ou ilegível é 'sem valor' (null), nunca 0", () => {
    expect(parseCurrencyInput("")).toBeNull();
    expect(parseCurrencyInput("   ")).toBeNull();
    expect(parseCurrencyInput("abc")).toBeNull();
    expect(parseCurrencyInput("1,2,3")).toBeNull();
  });

  it("um zero digitado de verdade continua sendo 0", () => {
    expect(parseCurrencyInput("0,00")).toBe(0);
  });
});

describe("splitCurrency", () => {
  it("separa sinal e R$, reais e centavos, que juntos dão o formatCurrency", () => {
    expect(splitCurrency(1234.5)).toEqual({ prefix: "R$ ", whole: "1.234", cents: ",50" });
    expect(splitCurrency(-50)).toEqual({ prefix: "- R$ ", whole: "50", cents: ",00" });
    expect(splitCurrency(10, { forceSign: "+" })).toEqual({ prefix: "+ R$ ", whole: "10", cents: ",00" });
    const parts = splitCurrency(987654.32);
    expect(parts.prefix + parts.whole + parts.cents).toBe(formatCurrency(987654.32));
  });
});

describe("formatCompactCurrency", () => {
  it("abaixo de mil mostra o valor redondo, sem centavos", () => {
    expect(formatCompactCurrency(100)).toBe("R$ 100");
    expect(formatCompactCurrency(849.6)).toBe("R$ 850");
    expect(formatCompactCurrency(0)).toBe("R$ 0");
  });

  it("de mil em diante usa 'mil' e 'mi', com vírgula", () => {
    expect(formatCompactCurrency(1200)).toBe("R$ 1,2 mil");
    expect(formatCompactCurrency(1000)).toBe("R$ 1 mil");
    expect(formatCompactCurrency(999.7)).toBe("R$ 1 mil");
    expect(formatCompactCurrency(125400)).toBe("R$ 125 mil");
    expect(formatCompactCurrency(999_800)).toBe("R$ 1 mi");
    expect(formatCompactCurrency(3_400_000)).toBe("R$ 3,4 mi");
  });

  it("negativo com o sinal antes do R$, como no resto do app", () => {
    expect(formatCompactCurrency(-1500)).toBe("- R$ 1,5 mil");
  });
});

describe("formatShare", () => {
  it("porcentagem com vírgula e sem casa decimal quando é redonda", () => {
    expect(formatShare(50)).toBe("50%");
    expect(formatShare(33.333)).toBe("33,3%");
    expect(formatShare(0.04)).toBe("0%");
    expect(formatShare(99.96)).toBe("100%");
    expect(formatShare(Number.NaN)).toBe("0%");
  });
});

describe("formatChange", () => {
  it("variação com sinal e uma casa, com vírgula", () => {
    expect(formatChange(12.53)).toBe("+12,5%");
    expect(formatChange(-8)).toBe("-8,0%");
    expect(formatChange(0)).toBe("+0,0%");
  });
});

describe("pressAmountKey", () => {
  const type = (...keys: Parameters<typeof pressAmountKey>[1][]) => keys.reduce(pressAmountKey, "");

  it("entra pelos centavos, com o 00 e o apagar", () => {
    expect(type("8", "7", "3", "0")).toBe("87,30");
    expect(type("1", "5", "00", "00")).toBe("1.500,00");
    expect(type("8", "7", "back")).toBe("0,08");
    expect(type("8", "back", "back")).toBe("");
  });

  it("só zeros continua vazio, e tecla presa não passa do limite", () => {
    expect(type("0", "00")).toBe("");
    expect(pressAmountKey("999.999.999,99", "1")).toBe("999.999.999,99");
  });
});
