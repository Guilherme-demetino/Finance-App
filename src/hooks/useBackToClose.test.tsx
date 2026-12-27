import React from "react";
import { BackHandler } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { useBackToClose } from "./useBackToClose";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Probe({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  useBackToClose(visible, onClose);
  return null;
}

it("o voltar do Android fecha só enquanto o formulário está aberto", () => {
  const remove = jest.fn();
  const listen = jest.spyOn(BackHandler, "addEventListener").mockReturnValue({ remove } as never);
  const first = jest.fn();
  const latest = jest.fn();
  let tree!: ReactTestRenderer;

  act(() => {
    tree = create(<Probe visible={false} onClose={first} />);
  });
  expect(listen).not.toHaveBeenCalled();

  act(() => tree.update(<Probe visible onClose={first} />));
  act(() => tree.update(<Probe visible onClose={latest} />));
  expect(listen).toHaveBeenCalledTimes(1);

  // `true` diz ao Android que o toque já foi tratado (não sai da tela).
  const onBack = listen.mock.calls[0][1] as () => boolean;
  expect(onBack()).toBe(true);
  expect(first).not.toHaveBeenCalled();
  expect(latest).toHaveBeenCalledTimes(1);

  act(() => tree.update(<Probe visible={false} onClose={latest} />));
  expect(remove).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
  listen.mockRestore();
});
