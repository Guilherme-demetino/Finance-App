import React from "react";
import { AccessibilityInfo, Animated } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { Skeleton, SkeletonBlock, SkeletonCard, SkeletonRows } from "./Skeleton";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function mount(element: React.ReactElement) {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(element);
  });
  return tree;
}

const busyNodes = (tree: ReactTestRenderer) =>
  tree.root.findAll((node) => typeof node.type === "string" && node.props.accessibilityLabel === "Carregando");

describe("Skeleton", () => {
  afterEach(() => jest.restoreAllMocks());

  it("para leitor de tela é um único 'Carregando', ocupado", async () => {
    const tree = await mount(<SkeletonRows count={4} withHeader />);
    const nodes = busyNodes(tree);
    expect(nodes).toHaveLength(1);
    expect(nodes[0].props.accessible).toBe(true);
    expect(nodes[0].props.accessibilityState).toEqual({ busy: true });
    await act(async () => tree.unmount());
  });

  it("desenha uma linha por item pedido (ícone, nome, detalhe e valor)", async () => {
    const tree = await mount(<SkeletonRows count={3} />);
    // 4 blocos por linha.
    expect(tree.root.findAllByType(SkeletonBlock)).toHaveLength(12);
    await act(async () => tree.unmount());
  });

  it("o cartão tem título e as linhas pedidas", async () => {
    const tree = await mount(<SkeletonCard rows={2} />);
    expect(tree.root.findAllByType(SkeletonBlock)).toHaveLength(1 + 2 * 2);
    await act(async () => tree.unmount());
  });

  it("pulsa em loop e para ao sair da tela", async () => {
    const stop = jest.fn();
    const loop = jest.spyOn(Animated, "loop").mockReturnValue({ start: jest.fn(), stop, reset: jest.fn() });
    const tree = await mount(
      <Skeleton>
        <SkeletonBlock />
      </Skeleton>,
    );
    expect(loop).toHaveBeenCalled();
    await act(async () => tree.unmount());
    expect(stop).toHaveBeenCalled();
  });

  it("com 'Remover animações' ligado, fica parado", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const start = jest.fn();
    const stop = jest.fn();
    jest.spyOn(Animated, "loop").mockReturnValue({ start, stop, reset: jest.fn() });
    const tree = await mount(
      <Skeleton>
        <SkeletonBlock />
      </Skeleton>,
    );
    // O primeiro render ainda não sabe da opção; ao saber, a animação é parada e não volta.
    expect(stop).toHaveBeenCalled();
    expect(start).toHaveBeenCalledTimes(1);
    await act(async () => tree.unmount());
  });
});
