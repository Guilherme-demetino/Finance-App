import { clearLegacyPin, getLegacyPin, hasFinancialData } from "../database/security";
import { logError } from "../utils/logger";
import { getStoredPin, savePin } from "../utils/security";

/**
 * - `ask`: há um PIN salvo, pede ele.
 * - `create`: primeiro acesso, cadastra um.
 * - `missing`: não há PIN, mas há dados (ex.: o backup do Android trouxe o banco para outro celular, e o cofre do PIN
 *   não vai junto). Criar outro exige antes a prova de quem é o dono do celular.
 * - `read-failed`: não deu para ler; mostra o erro e deixa tentar de novo, sem cadastrar outro por cima.
 */
export type PinState =
  | { status: "ask"; storedPin: string }
  | { status: "create" }
  | { status: "missing" }
  | { status: "read-failed" };

/**
 * Decide o que a tela de PIN faz ao abrir (migrando o PIN legado, se houver). Separado da tela: é só a
 * decisão, sem nada de desenho.
 */
export async function resolvePinState(): Promise<PinState> {
  try {
    const existingPin = await getStoredPin();
    if (existingPin) return { status: "ask", storedPin: existingPin };

    // Migração: PIN antigo pode existir em texto puro no SQLite
    // (versão anterior, antes do expo-secure-store). Move para o
    // SecureStore e limpa o registro legado.
    const legacyPin = await getLegacyPin();
    if (legacyPin) {
      await savePin(legacyPin);
      await clearLegacyPin();
      return { status: "ask", storedPin: legacyPin };
    }
    return { status: (await hasFinancialData()) ? "missing" : "create" };
  } catch (error) {
    // Falha de leitura não é "sem PIN": cadastrar aqui deixaria qualquer um trocar o PIN e entrar.
    logError("Erro ao verificar PIN:", error);
    return { status: "read-failed" };
  }
}
