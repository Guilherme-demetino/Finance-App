import { useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useRef } from "react";

const RETRY_MS = 500;

/**
 * `router.replace` que insiste até esta tela sair. A fila de navegação do Expo Router é uma só para o processo: quando o
 * app é aberto de novo antes de o Android terminar de fechar a tela anterior, a antiga pode consumir o pedido da nova, que
 * ficaria parada (ex.: nas boas-vindas, como se fosse o primeiro acesso). Só para navegação que sempre tira a tela atual.
 */
export function useReplaceRoute(): (href: Href) => void {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) clearInterval(timer.current);
    },
    [],
  );

  return useCallback(
    (href: Href) => {
      if (timer.current !== null) clearInterval(timer.current);
      timer.current = setInterval(() => router.replace(href), RETRY_MS);
      router.replace(href);
    },
    [router],
  );
}
