import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { FormSheetHostContext, useRegisterFormSheet } from "./FormSheetHostContext";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Sheet({ visible }: { visible: boolean }) {
  useRegisterFormSheet(visible);
  return null;
}

describe("useRegisterFormSheet", () => {
  it("avisa a moldura ao abrir e ao fechar (e ao desmontar aberto)", () => {
    const register = jest.fn();
    const host = { register };
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(
        <FormSheetHostContext.Provider value={host}>
          <Sheet visible={false} />
        </FormSheetHostContext.Provider>,
      );
    });
    expect(register).not.toHaveBeenCalled();

    act(() =>
      tree.update(
        <FormSheetHostContext.Provider value={host}>
          <Sheet visible />
        </FormSheetHostContext.Provider>,
      ),
    );
    expect(register).toHaveBeenLastCalledWith(1);

    act(() =>
      tree.update(
        <FormSheetHostContext.Provider value={host}>
          <Sheet visible={false} />
        </FormSheetHostContext.Provider>,
      ),
    );
    expect(register).toHaveBeenLastCalledWith(-1);

    act(() =>
      tree.update(
        <FormSheetHostContext.Provider value={host}>
          <Sheet visible />
        </FormSheetHostContext.Provider>,
      ),
    );
    act(() => tree.unmount());
    expect(register.mock.calls.map(([delta]) => delta)).toEqual([1, -1, 1, -1]);
  });

  it("fora do dashboard (sem moldura) não faz nada", () => {
    let tree!: ReactTestRenderer;
    expect(() =>
      act(() => {
        tree = create(<Sheet visible />);
      }),
    ).not.toThrow();
    act(() => tree.unmount());
  });
});
