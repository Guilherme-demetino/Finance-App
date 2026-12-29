import { FAB_SHOWN, nextFabScroll } from "./fabScroll";

/** Rola por estas posições e devolve se o "+" ficou escondido em cada uma. */
function hiddenAt(positions: number[]): boolean[] {
  let state = FAB_SHOWN;
  let previous: number | null = null;
  return positions.map((y) => {
    state = nextFabScroll(state, y, previous);
    previous = y;
    return state.hidden;
  });
}

describe('o "+" ao rolar', () => {
  it("some ao descer, mesmo devagar, e volta ao subir", () => {
    expect(hiddenAt([0, 10, 20, 30, 40, 60])).toEqual([false, false, false, true, true, true]);
    expect(hiddenAt([0, 100, 200, 190, 180, 170])).toEqual([false, true, true, true, true, false]);
  });

  it("um tremor do dedo não muda nada", () => {
    expect(hiddenAt([0, 15, 5, 20, 10])).toEqual([false, false, false, false, false]);
    expect(hiddenAt([0, 100, 90, 105, 95])).toEqual([false, true, true, true, true]);
  });

  it("no topo está sempre à vista", () => {
    expect(hiddenAt([0, 30, 5])).toEqual([false, true, false]);
  });

  it("trocar para uma aba já rolada não esconde", () => {
    expect(hiddenAt([0, 600, 595])).toEqual([false, false, false]);
  });
});
