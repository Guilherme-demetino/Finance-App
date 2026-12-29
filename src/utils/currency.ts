interface FormatCurrencyOptions {
  /** Força o prefixo de sinal ("+" ou "-") independente do valor recebido. */
  forceSign?: "+" | "-";
}

/**
 * Formata um número como moeda brasileira (R$ 1.234,56), sempre com
 * separador de milhar e duas casas decimais. Valores negativos usam
 * "- R$" (em vez de "R$ -"), seguindo a convenção do resto do app.
 */
export function formatCurrency(
  value: number,
  options?: FormatCurrencyOptions,
): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  const magnitude = Math.abs(safeValue).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  let signPrefix = "";
  if (options?.forceSign) {
    signPrefix = `${options.forceSign} `;
  } else if (safeValue < 0) {
    signPrefix = "- ";
  }

  return `${signPrefix}R$ ${magnitude}`;
}

/** Sem os centavos quando são zero ("R$ 1.500", "R$ 12,04"), para textos curtos. */
export function formatShortCurrency(value: number): string {
  return formatCurrency(value).replace(/,00$/, "");
}

/**
 * Valor em reais dividido em partes, para desenhar "R$" e os centavos menores que o valor
 * nos saldos grandes: `prefix` traz o sinal e o "R$ ", `whole` os reais com separador de
 * milhar e `cents` a vírgula com os centavos. Juntas, as três partes dão `formatCurrency`.
 */
export function splitCurrency(
  value: number,
  options?: FormatCurrencyOptions,
): { prefix: string; whole: string; cents: string } {
  const text = formatCurrency(value, options);
  const match = /^(.*R\$ )([\d.]+)(,\d{2})$/.exec(text);
  if (!match) return { prefix: "", whole: text, cents: "" };
  return { prefix: match[1], whole: match[2], cents: match[3] };
}

/**
 * Valor resumido para pouco espaço (o centro de um gráfico): "R$ 850", "R$ 1,2 mil",
 * "R$ 3,4 mi". Sem centavos; uma casa decimal até 100 mil/milhões e nenhuma acima disso.
 */
export function formatCompactCurrency(value: number): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  const sign = safeValue < 0 ? "- " : "";
  const abs = Math.abs(safeValue);
  const format = (n: number, digits: number) =>
    n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: digits });

  if (Math.round(abs) < 1000) return `${sign}R$ ${format(Math.round(abs), 0)}`;
  const millions = abs >= 999_500;
  const scaled = abs / (millions ? 1_000_000 : 1000);
  const rounded = Number(scaled.toFixed(scaled < 100 ? 1 : 0));
  return `${sign}R$ ${format(rounded, scaled < 100 ? 1 : 0)} ${millions ? "mi" : "mil"}`;
}

/**
 * Parte de um todo em porcentagem, no jeito brasileiro: "50%", "33,3%", "0,5%".
 * Uma casa decimal no máximo, e nenhuma quando o número é redondo.
 */
export function formatShare(percent: number): string {
  const safe = Number.isFinite(percent) ? percent : 0;
  const rounded = Number(safe.toFixed(1));
  return `${rounded.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 1 })}%`;
}

/**
 * Variação em porcentagem, sempre com sinal e uma casa: "+12,5%", "-8,0%", "+0,0%".
 * Para o quanto algo subiu ou caiu (reajuste de assinatura); parte de um todo é `formatShare`.
 */
export function formatChange(percent: number): string {
  const safe = Number.isFinite(percent) ? percent : 0;
  const text = Math.abs(safe).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `${safe >= 0 ? "+" : "-"}${text}%`;
}

/**
 * Divide um valor total em N parcelas de valor igual, em centavos, para
 * não perder nem sobrar centavo por arredondamento — a diferença cai
 * inteira na última parcela.
 */
export function splitAmountIntoInstallments(
  total: number,
  count: number,
): number[] {
  if (count <= 1) return [total];

  const totalCents = Math.round(total * 100);
  const baseCents = Math.floor(totalCents / count);
  const remainderCents = totalCents - baseCents * count;

  const installments = new Array(count).fill(baseCents / 100);
  installments[count - 1] = (baseCents + remainderCents) / 100;
  return installments;
}

/**
 * Máscara de moeda para campos de texto: recebe o que o usuário digitou
 * (dígitos crus, ex: "150") e devolve formatado como "1,50" enquanto ele
 * digita (interpreta os dígitos como centavos).
 */
export function formatCurrencyInput(value: string): string {
  const numbers = value.replace(/\D/g, "");
  if (!numbers) return "";

  const amount = (Number(numbers) / 100).toFixed(2);
  const parts = amount.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return parts.join(",");
}

export type AmountKey = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "00" | "back";

/** Até R$ 999.999.999,99: mais que isso é tecla presa. */
const MAX_AMOUNT_DIGITS = 11;

/** Uma tecla do teclado de dinheiro: "0,87" + "3" → "8,73". Só zeros continua vazio. */
export function pressAmountKey(value: string, key: AmountKey): string {
  const digits = value.replace(/\D/g, "").replace(/^0+/, "");
  const next = key === "back" ? digits.slice(0, -1) : digits + key;
  if (next.length > MAX_AMOUNT_DIGITS) return value;
  return Number(next) === 0 ? "" : formatCurrencyInput(next);
}

/**
 * O número de um campo de valor como o app o mostra ("1.250,50" → 1250.5). Vazio ou ilegível
 * devolve null (campo sem valor), nunca 0: 0 seria um limite de verdade.
 */
export function parseCurrencyInput(text: string): number | null {
  const cleaned = text.trim().replace(/\./g, "").replace(",", ".");
  if (cleaned === "") return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

/** Um valor já salvo, no formato do campo de dinheiro (1250.5 → "1.250,50"). */
export function toCurrencyInput(value: number): string {
  return formatCurrencyInput(String(Math.round(value * 100)));
}
