import { useSyncExternalStore } from "react";

/**
 * Se o app está desbloqueado nesta execução. Fica só na memória, de propósito: app reaberto começa bloqueado.
 * As rotas protegidas do layout raiz dependem disto, então link nenhum (`myapp://...`) abre tela sem o PIN.
 *
 * - `locked`: só boas-vindas e PIN abrem.
 * - `onboarding`: PIN recém-criado, no pré-cadastro. Só ele abre, e a trava de 1 minuto não vale.
 * - `unlocked`: tudo abre.
 */
export type AppLockStatus = "locked" | "onboarding" | "unlocked";

// Tempo fora do app a partir do qual ele volta pedindo PIN/biometria.
export const LOCK_AFTER_BACKGROUND_MS = 60_000;

let status: AppLockStatus = "locked";
const listeners = new Set<() => void>();

export function getAppLockStatus(): AppLockStatus {
  return status;
}

export function setAppLockStatus(next: AppLockStatus): void {
  if (next === status) return;
  status = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAppLockStatus(): AppLockStatus {
  return useSyncExternalStore(subscribe, getAppLockStatus, getAppLockStatus);
}
