import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { PLACEHOLDER_DELAY_MS, useLoadingPlaceholder } from "./useLoadingPlaceholder";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let shown: boolean[] = [];
function Probe({ isLoading, hasContent }: { isLoading: boolean; hasContent: boolean }) {
  shown.push(useLoadingPlaceholder(isLoading, hasContent));
  return null;
}
const last = () => shown[shown.length - 1];

describe("useLoadingPlaceholder", () => {
  let tree: ReactTestRenderer | undefined;
  beforeEach(() => {
    jest.useFakeTimers();
    shown = [];
    tree = undefined;
  });
  afterEach(() => {
    act(() => tree?.unmount());
    jest.useRealTimers();
  });

  const render = (isLoading: boolean, hasContent: boolean) =>
    act(() => {
      if (tree) tree.update(<Probe isLoading={isLoading} hasContent={hasContent} />);
      else tree = create(<Probe isLoading={isLoading} hasContent={hasContent} />);
    });

  it("sem nada na tela, mostra os blocos na hora; acabou de carregar, some", () => {
    render(true, false);
    expect(last()).toBe(true);
    render(false, true);
    expect(last()).toBe(false);
  });

  it("com conteúdo na tela, uma leitura rápida não pisca", () => {
    render(true, true);
    expect(last()).toBe(false);
    act(() => jest.advanceTimersByTime(PLACEHOLDER_DELAY_MS - 50));
    render(false, true);
    act(() => jest.advanceTimersByTime(PLACEHOLDER_DELAY_MS));
    expect(shown).not.toContain(true);
  });

  it("com conteúdo na tela, uma leitura demorada (troca de mês) mostra os blocos e volta ao normal", () => {
    render(true, true);
    act(() => jest.advanceTimersByTime(PLACEHOLDER_DELAY_MS));
    expect(last()).toBe(true);
    render(false, true);
    expect(last()).toBe(false);
    // A próxima leitura começa esperando de novo, não herda o "já esperou".
    render(true, true);
    expect(last()).toBe(false);
  });
});
