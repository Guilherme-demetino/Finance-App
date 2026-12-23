import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

/** Começo do nome do CSV exportado (a limpeza da pasta temporária o reconhece por aqui). */
export const CSV_FILE_PREFIX = "financas-backup-";

/** Grava um texto num arquivo novo na pasta de cache do app (apagando um de mesmo nome). */
export function writeCacheFile(fileName: string, text: string): File {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.write(text);
  return file;
}

/**
 * Abre o compartilhamento do Android com o arquivo. Devolve false quando o aparelho não tem
 * compartilhamento (quem chama avisa o usuário).
 */
export async function shareFile(
  file: File,
  options: { mimeType: string; dialogTitle: string; UTI: string },
): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(file.uri, options);
  return true;
}
