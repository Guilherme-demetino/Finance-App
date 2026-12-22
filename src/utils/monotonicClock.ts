/**
 * Milissegundos desde que o celular ligou. Mudar a data/hora do aparelho não mexe nele, ao contrário de `Date.now()`.
 * Volta a zero quando o celular reinicia e pode parar enquanto ele dorme (tela apagada).
 */
export function monotonicNow(): number {
  return performance.now();
}
