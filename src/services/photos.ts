import { Directory, File, Paths } from "expo-file-system";

import { clearUserAvatar, getUser, updateUserAvatar } from "../database/users";
import { logError } from "../utils/logger";

/**
 * O seletor de imagens devolve sempre uma cópia na pasta temporária do app (`cache/ImagePicker`), que o Android pode
 * esvaziar quando quiser. A foto do perfil precisa sair de lá; as outras (recibos) são apagadas depois de usadas.
 */
const PICKER_FOLDER = "ImagePicker";
const AVATAR_PREFIX = "avatar-";
// Uma foto recém-escolhida (ex.: no pré-cadastro, ainda sem salvar) não é sobra.
const KEEP_MS = 60 * 60 * 1000;

/** Só as cópias do seletor: nunca a foto original da galeria. */
const isPickerCopy = (uri: string) => uri.startsWith("file://") && uri.includes(`/${PICKER_FOLDER}/`);
const fileName = (uri: string) => uri.slice(uri.lastIndexOf("/") + 1);

/** Apaga a cópia de uma foto escolhida que já foi usada. Nunca lança: é só limpeza. */
export function deletePickedPhoto(uri: string): void {
  if (!isPickerCopy(uri)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch (error) {
    logError("Erro ao apagar a cópia da foto:", error);
  }
}

/** Apaga as fotos de perfil guardadas, menos a `keepUri`. */
export function deleteAvatars(keepUri?: string): void {
  try {
    for (const entry of new Directory(Paths.document).list()) {
      if (!(entry instanceof File) || !entry.name.startsWith(AVATAR_PREFIX)) continue;
      if (keepUri === undefined || entry.name !== fileName(keepUri)) entry.delete();
    }
  } catch (error) {
    logError("Erro ao apagar fotos de perfil antigas:", error);
  }
}

/** Guarda a foto do perfil na pasta permanente do app e devolve o endereço novo. Lança se não der para salvar. */
export async function saveAvatar(pickedUri: string, fallbackName: string): Promise<string> {
  const extension = /\.\w+$/.exec(pickedUri)?.[0] ?? ".jpg";
  // Nome novo a cada foto: com o mesmo nome, a tela continuaria mostrando a anterior, que fica na memória.
  const destination = new File(Paths.document, `${AVATAR_PREFIX}${Date.now()}${extension}`);
  await new File(pickedUri).copy(destination);
  await updateUserAvatar(destination.uri, fallbackName);
  // Só depois de gravado no banco: uma falha antes disso não pode deixar o perfil sem foto.
  deleteAvatars(destination.uri);
  deletePickedPhoto(pickedUri);
  return destination.uri;
}

/**
 * Na abertura: leva para a pasta permanente a foto do perfil de versões antigas (ou esquece a que o Android já apagou)
 * e limpa as cópias que sobraram no seletor. Nunca lança: não pode atrapalhar a abertura do app.
 */
export async function tidyPhotos(now: number = Date.now()): Promise<void> {
  try {
    const user = await getUser();
    if (user?.avatar && isPickerCopy(user.avatar)) {
      if (new File(user.avatar).exists) await saveAvatar(user.avatar, user.name);
      else await clearUserAvatar();
    }

    const picked = new Directory(Paths.cache, PICKER_FOLDER);
    if (!picked.exists) return;
    for (const entry of picked.list()) {
      if (entry instanceof File && Math.abs(now - (entry.lastModified ?? 0)) > KEEP_MS) entry.delete();
    }
  } catch (error) {
    // Se a foto do perfil não pôde ser levada, a limpeza não roda: ela ainda está na pasta temporária.
    logError("Erro ao organizar as fotos:", error);
  }
}
