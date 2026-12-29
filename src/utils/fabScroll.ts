/** Quanto precisa rolar numa direção para o "+" sumir ou voltar: um tremor do dedo não conta. */
const THRESHOLD = 24;
/** Um salto maior que isso de uma vez não é o dedo: é outra aba, com a sua própria posição. */
const JUMP = 300;
/** Perto do topo o "+" está sempre à vista. */
const TOP = 8;

export interface FabScroll {
  hidden: boolean;
  /** Ponto de onde se mede: o mais alto desde que apareceu ou o mais baixo desde que sumiu. */
  anchor: number;
}

export const FAB_SHOWN: FabScroll = { hidden: false, anchor: Number.MAX_SAFE_INTEGER };

/** Rolar para baixo esconde o "+", rolar para cima traz de volta. Roda na thread da animação (por isso "worklet"). */
export function nextFabScroll({ hidden, anchor }: FabScroll, y: number, previousY: number | null): FabScroll {
  "worklet";
  if (y <= TOP) return { hidden: false, anchor: y };
  if (previousY !== null && Math.abs(y - previousY) > JUMP) return { hidden, anchor: y };
  if (hidden) {
    const lowest = Math.max(anchor, y);
    return lowest - y > THRESHOLD ? { hidden: false, anchor: y } : { hidden, anchor: lowest };
  }
  const highest = Math.min(anchor, y);
  return y - highest > THRESHOLD ? { hidden: true, anchor: y } : { hidden, anchor: highest };
}
