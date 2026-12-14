/**
 * De onde veio o app instalado: "play" (Play Store) ou "apk" (instalado por fora, pelo arquivo).
 * Definido na hora do build pelo app.config.js (`extra.distribution`). Na versão da Play Store a
 * atualização por APK some: a política da loja não deixa o app se atualizar por outro caminho.
 */
export type Distribution = "play" | "apk";

/** Lê a distribuição do `extra` da configuração do app; qualquer outro valor (ou nenhum) vale "apk". */
export function distributionFrom(extra: unknown): Distribution {
  if (extra && typeof extra === "object" && (extra as { distribution?: unknown }).distribution === "play") return "play";
  return "apk";
}
