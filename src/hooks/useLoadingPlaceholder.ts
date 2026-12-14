import { useEffect, useState } from "react";

/** Quanto esperar antes de trocar um conteúdo já na tela pelos blocos de carregamento. */
export const PLACEHOLDER_DELAY_MS = 200;

/**
 * Se a tela deve mostrar os blocos cinza de carregamento agora.
 * - Sem nada para mostrar ainda (primeira leitura, mês vazio): mostra na hora.
 * - Com conteúdo na tela (ex.: recarregando depois de salvar): só depois de `delayMs`. O banco é
 *   local e quase sempre responde antes, então a lista não pisca a cada lançamento salvo; a troca
 *   de mês, que demora mais, ainda mostra os blocos.
 */
export function useLoadingPlaceholder(isLoading: boolean, hasContent: boolean, delayMs = PLACEHOLDER_DELAY_MS): boolean {
  const [waitedLongEnough, setWaitedLongEnough] = useState(false);

  useEffect(() => {
    if (!isLoading || !hasContent) return;
    const timer = setTimeout(() => setWaitedLongEnough(true), delayMs);
    return () => {
      clearTimeout(timer);
      setWaitedLongEnough(false);
    };
  }, [isLoading, hasContent, delayMs]);

  if (!isLoading) return false;
  return !hasContent || waitedLongEnough;
}
