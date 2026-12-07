import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Igual a useState, mas lembra o último valor entre aberturas do app.
 *
 * Começa com `initial` (a tela aparece na hora, sem esperar o banco) e, assim que a leitura
 * termina, troca para o valor salvo. `load` devolve `undefined` quando não há nada salvo.
 * Se o usuário já mudou o valor antes da leitura terminar, a escolha dele vale e o valor
 * salvo é ignorado. Toda mudança feita pelo usuário é gravada com `save`.
 */
export function useRememberedState<T>(
  initial: T | (() => T),
  load: () => Promise<T | undefined>,
  save: (value: T) => Promise<void>,
): [T, (value: T) => void] {
  const [value, setValue] = useState(initial);
  const changedByUser = useRef(false);
  const loadRef = useRef(load);
  const saveRef = useRef(save);

  useEffect(() => {
    saveRef.current = save;
  });

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => loadRef.current())
      .then(
        (saved) => {
          if (active && !changedByUser.current && saved !== undefined) setValue(() => saved);
        },
        () => {},
      );
    return () => {
      active = false;
    };
  }, []);

  const update = useCallback((next: T) => {
    changedByUser.current = true;
    setValue(() => next);
    void saveRef.current(next);
  }, []);

  return [value, update];
}
