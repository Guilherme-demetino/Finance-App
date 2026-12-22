import { clearLegacyPin, getLegacyPin } from "../database/security";
import { logError } from "../utils/logger";
import { getStoredPin, savePin } from "../utils/security";

export interface PinState {
  isSettingUp: boolean;
  storedPin?: string;
  hadExistingPin?: boolean;
  /** Não deu para ler o PIN: a tela mostra o erro e deixa tentar de novo, sem cadastrar outro por cima. */
  readFailed?: boolean;
}

/**
 * Decide se a tela de PIN cadastra um PIN novo ou pede o já existente (migrando o PIN legado,
 * se houver). Separado da tela: é o fluxo de criar/trocar/conferir, sem nada de desenho.
 */
export async function resolvePinState(isChangeFlow: boolean): Promise<PinState> {
  try {
    const existingPin = await getStoredPin();

    if (isChangeFlow) {
      // Troca de PIN: o usuário já está autenticado (a tela confere), sempre pede um novo.
      return { hadExistingPin: !!existingPin, isSettingUp: true };
    }

    if (existingPin) return { storedPin: existingPin, isSettingUp: false };

    // Migração: PIN antigo pode existir em texto puro no SQLite
    // (versão anterior, antes do expo-secure-store). Move para o
    // SecureStore e limpa o registro legado.
    const legacyPin = await getLegacyPin();
    if (legacyPin) {
      await savePin(legacyPin);
      await clearLegacyPin();
      return { storedPin: legacyPin, isSettingUp: false };
    }
    return { isSettingUp: true };
  } catch (error) {
    // Falha de leitura não é "sem PIN": cadastrar aqui deixaria qualquer um trocar o PIN e entrar.
    logError("Erro ao verificar PIN:", error);
    return { isSettingUp: false, readFailed: true };
  }
}
