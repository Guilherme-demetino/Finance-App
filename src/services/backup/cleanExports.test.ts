import { cleanOldExports } from "./cleanExports";

const HOUR = 60 * 60 * 1000;
const NOW = 100 * HOUR;
const mockFiles = new Map<string, number | null>();
const mockState = { listFails: false };

jest.mock("expo-file-system", () => {
  class File {
    private path: string;
    constructor(path: string) {
      this.path = path;
    }
    get name() {
      return this.path.split("/").pop();
    }
    get lastModified() {
      return mockFiles.get(this.path);
    }
    delete() {
      mockFiles.delete(this.path);
    }
  }
  class Directory {
    private path: string;
    constructor(...parts: string[]) {
      this.path = parts.join("/");
    }
    get name() {
      return this.path.split("/").pop();
    }
    get exists() {
      return this.list().length > 0;
    }
    list(): (File | Directory)[] {
      if (mockState.listFails) throw new Error("falha");
      const inside = [...mockFiles.keys()].filter((path) => path.startsWith(`${this.path}/`));
      const names = new Set(inside.map((path) => path.slice(this.path.length + 1).split("/")[0]));
      return [...names].map((name) => {
        const path = `${this.path}/${name}`;
        return mockFiles.has(path) ? new File(path) : new Directory(path);
      });
    }
  }
  return { File, Directory, Paths: { cache: "cache" } };
});

beforeEach(() => {
  mockFiles.clear();
  mockState.listFails = false;
});

it("apaga CSV, backup e relatório antigos", () => {
  mockFiles.set("cache/financas-backup-123.csv", NOW - 2 * HOUR);
  mockFiles.set("cache/meu-financeiro-backup-2026-12-22.json", NOW - 2 * HOUR);
  mockFiles.set("cache/Print/abc.pdf", NOW - 2 * HOUR);
  cleanOldExports(NOW);
  expect([...mockFiles.keys()]).toEqual([]);
});

it("mantém o que acabou de ser compartilhado (o outro app pode estar lendo)", () => {
  mockFiles.set("cache/meu-financeiro-backup-2026-12-22.json", NOW - HOUR / 2);
  mockFiles.set("cache/Print/abc.pdf", NOW - 1000);
  cleanOldExports(NOW);
  expect(mockFiles.size).toBe(2);
});

it("data no futuro (hora do celular mudou) ou desconhecida conta como antiga", () => {
  mockFiles.set("cache/financas-backup-1.csv", NOW + 5 * HOUR);
  mockFiles.set("cache/financas-backup-2.csv", null);
  cleanOldExports(NOW);
  expect(mockFiles.size).toBe(0);
});

it("não mexe em mais nada da pasta temporária", () => {
  const others = ["cache/Finance-update.apk", "cache/meu-financeiro-backup-x.txt", "cache/ImagePicker/financas-backup-1.csv"];
  others.forEach((path) => mockFiles.set(path, 0));
  cleanOldExports(NOW);
  expect([...mockFiles.keys()]).toEqual(others);
});

it("falha ao ler a pasta não atrapalha o app", () => {
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  mockState.listFails = true;
  expect(() => cleanOldExports(NOW)).not.toThrow();
  expect(log).toHaveBeenCalled();
  log.mockRestore();
});
