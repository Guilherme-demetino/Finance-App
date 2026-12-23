/** Sistema de arquivos de mentira (expo-file-system): caminho → data de modificação. */
export const files = new Map<string, number | null>();
export const failures = { list: false, copy: false };

const join = (parts: (string | { uri: string })[]) =>
  parts.map((part) => (typeof part === "string" ? part : part.uri)).join("/");

export class File {
  uri: string;
  constructor(...parts: (string | { uri: string })[]) {
    this.uri = join(parts);
  }
  get name() {
    return this.uri.split("/").pop() as string;
  }
  get exists() {
    return files.has(this.uri);
  }
  get lastModified() {
    return files.get(this.uri) ?? null;
  }
  async copy(destination: File) {
    if (failures.copy || !this.exists) throw new Error("falha ao copiar");
    files.set(destination.uri, Date.now());
  }
  delete() {
    if (!files.delete(this.uri)) throw new Error("arquivo não existe");
  }
}

export class Directory {
  uri: string;
  constructor(...parts: (string | { uri: string })[]) {
    this.uri = join(parts);
  }
  get name() {
    return this.uri.split("/").pop() as string;
  }
  get exists() {
    return [...files.keys()].some((path) => path.startsWith(`${this.uri}/`));
  }
  list(): (File | Directory)[] {
    if (failures.list) throw new Error("falha ao listar");
    const inside = [...files.keys()].filter((path) => path.startsWith(`${this.uri}/`));
    const names = new Set(inside.map((path) => path.slice(this.uri.length + 1).split("/")[0]));
    return [...names].map((name) => {
      const path = `${this.uri}/${name}`;
      return files.has(path) ? new File(path) : new Directory(path);
    });
  }
}

export const Paths = { cache: new Directory("file:///app/cache"), document: new Directory("file:///app/files") };

export function resetFakeFileSystem() {
  files.clear();
  failures.list = false;
  failures.copy = false;
}
