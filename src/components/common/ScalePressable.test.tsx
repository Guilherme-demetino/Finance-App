import React from "react";
import { AccessibilityInfo, Animated, Text, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { ScalePressable } from "./ScalePressable";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function mount(element: React.ReactElement) {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(element);
  });
  return tree;
}

describe("ScalePressable", () => {
  afterEach(() => jest.restoreAllMocks());

  it("continua um botão normal: repassa toque, rótulo e os próprios onPressIn/onPressOut", async () => {
    const onPress = jest.fn();
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();
    const tree = await mount(
      <ScalePressable accessibilityRole="button" accessibilityLabel="Abrir" onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut}>
        <Text>Abrir</Text>
      </ScalePressable>,
    );
    const touchable = tree.root.findByType(TouchableOpacity);

    expect(touchable.props.accessibilityLabel).toBe("Abrir");
    act(() => {
      touchable.props.onPressIn({});
      touchable.props.onPressOut({});
      touchable.props.onPress();
    });
    expect(onPressIn).toHaveBeenCalledTimes(1);
    expect(onPressOut).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("anima ao pressionar e não anima com 'Remover animações' ligado", async () => {
    const spring = jest.spyOn(Animated, "spring");

    const normal = await mount(<ScalePressable onPress={jest.fn()} />);
    act(() => normal.root.findByType(TouchableOpacity).props.onPressIn({}));
    expect(spring).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 0.97 }));
    act(() => normal.unmount());

    spring.mockClear();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const reduced = await mount(<ScalePressable onPress={jest.fn()} />);
    act(() => reduced.root.findByType(TouchableOpacity).props.onPressIn({}));
    expect(spring).not.toHaveBeenCalled();
    act(() => reduced.unmount());
  });
});
