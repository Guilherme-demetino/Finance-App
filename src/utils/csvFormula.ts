/**
 * Excel e afins executam como fórmula a célula que começa com estes caracteres, e a descrição pode ter vindo de um
 * extrato de outra pessoa. O apóstrofo na frente faz a planilha tratar como texto; ao importar de volta ele sai.
 */
const FORMULA = /^'*[=+\-@\t\r]/;

export function escapeFormula(value: string): string {
  return FORMULA.test(value) ? `'${value}` : value;
}

/** Desfaz o `escapeFormula`; um apóstrofo que não foi posto por ele continua no texto. */
export function unescapeFormula(value: string): string {
  return value.startsWith("'") && FORMULA.test(value) ? value.slice(1) : value;
}
