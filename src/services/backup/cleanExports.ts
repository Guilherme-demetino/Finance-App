import { Directory, File, Paths } from "expo-file-system";

import { BACKUP_FILE_PREFIX } from "../../utils/backup/backup";
import { logError } from "../../utils/logger";
import { CSV_FILE_PREFIX } from "./shareFile";

// O compartilhamento avisa que terminou ao escolher o app, mas ele (ex.: o Drive) pode seguir lendo o arquivo.
const KEEP_MS = 60 * 60 * 1000;

const isExport = (name: string) =>
  (name.startsWith(CSV_FILE_PREFIX) && name.endsWith(".csv")) ||
  (name.startsWith(BACKUP_FILE_PREFIX) && name.endsWith(".json"));

/** Pela distância, não só pelo passado: se a hora do celular mudou, uma data no futuro também conta como antiga. */
const isOld = (file: File, now: number) => Math.abs(now - (file.lastModified ?? 0)) > KEEP_MS;

/**
 * Apaga da pasta temporária as cópias já compartilhadas (CSV, backup e PDF do relatório) com mais de 1 hora: elas têm
 * todos os dados do app e só serviam para o envio. Nunca lança: uma falha aqui não pode atrapalhar a abertura do app.
 */
export function cleanOldExports(now: number = Date.now()): void {
  try {
    const candidates = new Directory(Paths.cache).list().filter((entry) => entry instanceof File && isExport(entry.name));
    // Só o expo-print usa esta pasta: tudo nela é relatório.
    const printed = new Directory(Paths.cache, "Print");
    if (printed.exists) candidates.push(...printed.list());

    for (const entry of candidates) {
      if (entry instanceof File && isOld(entry, now)) entry.delete();
    }
  } catch (error) {
    logError("Erro ao apagar as cópias antigas das exportações:", error);
  }
}
