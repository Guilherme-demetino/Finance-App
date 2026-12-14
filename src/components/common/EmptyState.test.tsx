import React from "react";
import { Text as RNText, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { EmptyState } from "./EmptyState";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const flat = (node: unknown): string => [node].flat(Infinity).join("");
const textOf = (tree: ReactTestRenderer) =>
  tree.root
    .findAllByType(RNText)
    .map((node) => flat(node.props.children))
    .join(" | ");

function mount(element: React.ReactElement) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(element);
  });
  return tree;
}

describe("EmptyState", () => {
  it("mostra título, frase e o botão de ação, que chama a ação", () => {
    const onAction = jest.fn();
    const tree = mount(
      <EmptyState icon="receipt-outline" title="Nada aqui" message="Comece agora." actionLabel="Nova transação" onAction={onAction} />,
    );

    expect(textOf(tree)).toBe("Nada aqui | Comece agora. | Nova transação");
    const button = tree.root.findByType(TouchableOpacity);
    expect(button.props.accessibilityRole).toBe("button");
    act(() => button.props.onPress());
    expect(onAction).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("sem ação (ou sem rótulo), não desenha botão", () => {
    const withoutHandler = mount(<EmptyState icon="trash-bin-outline" title="Lixeira vazia" actionLabel="Fazer algo" />);
    expect(withoutHandler.root.findAllByType(TouchableOpacity)).toHaveLength(0);
    act(() => withoutHandler.unmount());

    const withoutLabel = mount(<EmptyState icon="trash-bin-outline" title="Lixeira vazia" onAction={jest.fn()} />);
    expect(withoutLabel.root.findAllByType(TouchableOpacity)).toHaveLength(0);
    expect(textOf(withoutLabel)).toBe("Lixeira vazia");
    act(() => withoutLabel.unmount());
  });
});
