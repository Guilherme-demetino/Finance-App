import { createContext, useContext, useEffect } from "react";

/**
 * Quem desenha a barra de abas e o botão "+" (a moldura do dashboard) precisa saber quando um
 * formulário em cartão (TopFormSheet) está aberto dentro de uma aba: a barra flutua por cima das
 * telas e cobriria o fim do formulário. A moldura fornece `register`; o formulário avisa quando
 * abre e fecha. Fora do dashboard (ex.: cadastro inicial) não há moldura e nada acontece.
 */
export interface FormSheetHost {
  /** +1 quando um formulário abre, -1 quando fecha. */
  register: (delta: 1 | -1) => void;
}

export const FormSheetHostContext = createContext<FormSheetHost | null>(null);

/** Avisa a moldura (se houver) enquanto `visible` for verdadeiro. */
export function useRegisterFormSheet(visible: boolean): void {
  const host = useContext(FormSheetHostContext);
  useEffect(() => {
    if (!visible || !host) return;
    host.register(1);
    return () => host.register(-1);
  }, [visible, host]);
}
