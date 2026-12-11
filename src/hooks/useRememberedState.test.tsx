import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { useRememberedState } from "./useRememberedState";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Result = [string, (value: string) => void];

function setup(load: () => Promise<string | undefined>, save = jest.fn(async () => {})) {
  const seen: { current: Result | null } = { current: null };
  const Probe = () => {
    seen.current = useRememberedState("Dezembro", load, save);
    return null;
  };
  let root!: ReactTestRenderer;
  act(() => {
    root = create(<Probe />);
  });
  return { seen, save, root };
}

const flush = () => act(async () => {});

describe("useRememberedState", () => {
  it("começa no padrão e troca para o valor salvo quando a leitura termina", async () => {
    const { seen } = setup(async () => "Março");
    await flush();
    expect(seen.current?.[0]).toBe("Março");
  });

  it("sem nada salvo, fica no padrão", async () => {
    const { seen } = setup(async () => undefined);
    await flush();
    expect(seen.current?.[0]).toBe("Dezembro");
  });

  it("falha ao ler fica no padrão, sem quebrar", async () => {
    const { seen } = setup(async () => {
      throw new Error("banco fora");
    });
    await flush();
    expect(seen.current?.[0]).toBe("Dezembro");
  });

  it("mudar o valor grava a escolha", async () => {
    const { seen, save } = setup(async () => undefined);
    await flush();
    act(() => seen.current?.[1]("Abril"));
    expect(seen.current?.[0]).toBe("Abril");
    expect(save).toHaveBeenCalledWith("Abril");
  });

  it("se o usuário já trocou antes da leitura terminar, a escolha dele vale", async () => {
    let resolve!: (value: string) => void;
    const { seen } = setup(() => new Promise<string>((r) => (resolve = r)));
    await flush(); // a leitura começa, mas ainda não terminou
    act(() => seen.current?.[1]("Abril"));
    await act(async () => resolve("Março"));
    expect(seen.current?.[0]).toBe("Abril");
  });

  it("não grava nada só por carregar o valor salvo", async () => {
    const { save } = setup(async () => "Março");
    await flush();
    expect(save).not.toHaveBeenCalled();
  });
});
