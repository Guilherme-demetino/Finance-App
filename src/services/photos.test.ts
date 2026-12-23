import { resetDatabase } from "../database/sqlite";
import { getUser, updateUserAvatar } from "../database/users";
import { failures, files, resetFakeFileSystem } from "../test/fakeFileSystem";
import { createSqlJsDatabase } from "../test/sqliteFake";
import { deleteAvatars, deletePickedPhoto, saveAvatar, tidyPhotos } from "./photos";

const mockState: { db: unknown } = { db: null };
jest.mock("expo-sqlite", () => ({ openDatabaseSync: () => mockState.db }));
jest.mock("expo-file-system", () => jest.requireActual("../test/fakeFileSystem"));

const HOUR = 60 * 60 * 1000;
const NOW = 100 * HOUR;
const PICKER = "file:///app/cache/ImagePicker";
const SAVED = /^file:\/\/\/app\/files\/avatar-\d+\.png$/;
const avatar = async () => (await getUser())?.avatar ?? null;
const paths = () => [...files.keys()];

beforeAll(async () => {
  mockState.db = await createSqlJsDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  resetFakeFileSystem();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("deletePickedPhoto", () => {
  it("apaga a cópia do seletor, e nunca a foto da galeria", () => {
    files.set(`${PICKER}/recibo.jpg`, NOW);
    files.set("file:///sdcard/DCIM/foto.jpg", NOW);
    deletePickedPhoto(`${PICKER}/recibo.jpg`);
    deletePickedPhoto("file:///sdcard/DCIM/foto.jpg");
    deletePickedPhoto("content://media/ImagePicker/1");
    expect(paths()).toEqual(["file:///sdcard/DCIM/foto.jpg"]);
  });
});

describe("saveAvatar", () => {
  it("guarda na pasta permanente, grava no banco e apaga a cópia e a foto anterior", async () => {
    files.set("file:///app/files/avatar-1.jpg", NOW);
    files.set("file:///app/files/outro.db", NOW);
    files.set(`${PICKER}/nova.png`, NOW);

    const uri = await saveAvatar(`${PICKER}/nova.png`, "Ana");

    expect(uri).toMatch(SAVED);
    await expect(avatar()).resolves.toBe(uri);
    expect(paths().sort()).toEqual([uri, "file:///app/files/outro.db"].sort());
  });

  it("falha ao copiar: avisa quem chamou e mantém a foto anterior", async () => {
    files.set("file:///app/files/avatar-1.jpg", NOW);
    await updateUserAvatar("file:///app/files/avatar-1.jpg", "Ana");
    files.set(`${PICKER}/nova.png`, NOW);
    failures.copy = true;

    await expect(saveAvatar(`${PICKER}/nova.png`, "Ana")).rejects.toThrow();
    await expect(avatar()).resolves.toBe("file:///app/files/avatar-1.jpg");
    expect(files.has("file:///app/files/avatar-1.jpg")).toBe(true);
  });
});

describe("tidyPhotos", () => {
  it("leva a foto de perfil antiga para a pasta permanente e limpa os recibos esquecidos", async () => {
    files.set(`${PICKER}/perfil.png`, NOW - 50 * HOUR);
    files.set(`${PICKER}/recibo.jpg`, NOW - 2 * HOUR);
    await updateUserAvatar(`${PICKER}/perfil.png`, "Ana");

    await tidyPhotos(NOW);

    const uri = await avatar();
    expect(uri).toMatch(SAVED);
    expect(paths()).toEqual([uri]);
    await expect(getUser()).resolves.toMatchObject({ name: "Ana" });
  });

  it("se não der para levar a foto, não apaga nada", async () => {
    files.set(`${PICKER}/perfil.png`, NOW - 50 * HOUR);
    await updateUserAvatar(`${PICKER}/perfil.png`, "Ana");
    failures.copy = true;

    await tidyPhotos(NOW);

    await expect(avatar()).resolves.toBe(`${PICKER}/perfil.png`);
    expect(paths()).toEqual([`${PICKER}/perfil.png`]);
  });

  it("foto que o Android já apagou: volta para o ícone padrão, sem perder o nome", async () => {
    await updateUserAvatar(`${PICKER}/sumiu.png`, "Ana");
    await tidyPhotos(NOW);
    await expect(getUser()).resolves.toMatchObject({ name: "Ana", avatar: null });
  });

  it("foto já no lugar certo não é tocada, e a recém-escolhida fica", async () => {
    files.set("file:///app/files/avatar-1.jpg", 0);
    files.set(`${PICKER}/agora.jpg`, NOW - 1000);
    await updateUserAvatar("file:///app/files/avatar-1.jpg", "Ana");
    await tidyPhotos(NOW);
    await expect(avatar()).resolves.toBe("file:///app/files/avatar-1.jpg");
    expect(files.size).toBe(2);
  });

  it("falha ao listar não atrapalha a abertura", async () => {
    files.set(`${PICKER}/recibo.jpg`, 0);
    failures.list = true;
    await expect(tidyPhotos(NOW)).resolves.toBeUndefined();
  });
});

it("deleteAvatars sem exceção apaga todas (zerar o app)", () => {
  files.set("file:///app/files/avatar-1.jpg", 0);
  files.set("file:///app/files/outro.db", 0);
  deleteAvatars();
  expect(paths()).toEqual(["file:///app/files/outro.db"]);
});
