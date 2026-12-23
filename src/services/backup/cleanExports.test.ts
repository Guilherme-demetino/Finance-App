import { failures, files, resetFakeFileSystem } from "../../test/fakeFileSystem";
import { cleanOldExports } from "./cleanExports";

const HOUR = 60 * 60 * 1000;
const NOW = 100 * HOUR;
jest.mock("expo-file-system", () => jest.requireActual("../../test/fakeFileSystem"));

beforeEach(resetFakeFileSystem);

it("apaga CSV, backup e relatório antigos", () => {
  files.set("file:///app/cache/financas-backup-123.csv", NOW - 2 * HOUR);
  files.set("file:///app/cache/meu-financeiro-backup-2026-12-22.json", NOW - 2 * HOUR);
  files.set("file:///app/cache/Print/abc.pdf", NOW - 2 * HOUR);
  cleanOldExports(NOW);
  expect([...files.keys()]).toEqual([]);
});

it("mantém o que acabou de ser compartilhado (o outro app pode estar lendo)", () => {
  files.set("file:///app/cache/meu-financeiro-backup-2026-12-22.json", NOW - HOUR / 2);
  files.set("file:///app/cache/Print/abc.pdf", NOW - 1000);
  cleanOldExports(NOW);
  expect(files.size).toBe(2);
});

it("data no futuro (hora do celular mudou) ou desconhecida conta como antiga", () => {
  files.set("file:///app/cache/financas-backup-1.csv", NOW + 5 * HOUR);
  files.set("file:///app/cache/financas-backup-2.csv", null);
  cleanOldExports(NOW);
  expect(files.size).toBe(0);
});

it("não mexe em mais nada da pasta temporária", () => {
  const others = ["file:///app/cache/Finance-update.apk", "file:///app/cache/meu-financeiro-backup-x.txt", "file:///app/cache/ImagePicker/financas-backup-1.csv"];
  others.forEach((path) => files.set(path, 0));
  cleanOldExports(NOW);
  expect([...files.keys()]).toEqual(others);
});

it("falha ao ler a pasta não atrapalha o app", () => {
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  failures.list = true;
  expect(() => cleanOldExports(NOW)).not.toThrow();
  expect(log).toHaveBeenCalled();
  log.mockRestore();
});
