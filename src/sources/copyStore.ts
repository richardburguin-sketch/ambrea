import { getDb } from '../storage/db';

/**
 * Where Ambrea keeps its own copy of the photos chosen with « Choisir des photos » (D-21): the
 * browser's origin private file system (OPFS) when it can write there, IndexedDB otherwise.
 * Only Ambrea's own copies are ever written or deleted here — never an original photo
 * (CLAUDE.md rules 1 and 5).
 */
export interface CopyStore {
  has(sourceId: string, path: string): Promise<boolean>;
  put(sourceId: string, path: string, file: File): Promise<void>;
  get(sourceId: string, path: string): Promise<File | null>;
  /** Every copy of a source, with its path */
  list(sourceId: string): AsyncIterable<{ path: string; file: File }>;
  /** Deletes one copy (D-103: the photo is online now) */
  remove(sourceId: string, path: string): Promise<void>;
  /** Deletes every copy of a source, to free the space when the source is removed */
  removeAll(sourceId: string): Promise<void>;
}

/** IndexedDB copies: used when OPFS cannot be written (older Safari) and in unit tests. */
export class IdbCopyStore implements CopyStore {
  private key = (sourceId: string, path: string) => `${sourceId}|${path}`;

  async has(sourceId: string, path: string): Promise<boolean> {
    return (await (await getDb()).getKey('copies', this.key(sourceId, path))) !== undefined;
  }

  async put(sourceId: string, path: string, file: File): Promise<void> {
    await (await getDb()).put('copies', { key: this.key(sourceId, path), sourceId, path, file });
  }

  async get(sourceId: string, path: string): Promise<File | null> {
    return (await (await getDb()).get('copies', this.key(sourceId, path)))?.file ?? null;
  }

  async *list(sourceId: string): AsyncIterable<{ path: string; file: File }> {
    const records = await (await getDb()).getAllFromIndex('copies', 'bySource', sourceId);
    for (const record of records) yield { path: record.path, file: record.file };
  }

  async remove(sourceId: string, path: string): Promise<void> {
    await (await getDb()).delete('copies', this.key(sourceId, path));
  }

  async removeAll(sourceId: string): Promise<void> {
    const db = await getDb();
    const keys = await db.getAllKeysFromIndex('copies', 'bySource', sourceId);
    const tx = db.transaction('copies', 'readwrite');
    for (const key of keys) void tx.store.delete(key);
    await tx.done;
  }
}

/** Folder of the OPFS that holds Ambrea's copies, one sub-folder per source. */
const ROOT = 'ambrea-copies';

/** A file name usable as an OPFS entry name (one level, no separator). */
const entryName = (sourceId: string) => sourceId.replace(/[^\w.-]/g, '_');

type WritableHandle = FileSystemFileHandle & {
  createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }>;
};

/** OPFS copies (Chrome, Edge, Firefox, recent Safari): private to this site, not size-capped like IndexedDB. */
export class OpfsCopyStore implements CopyStore {
  private async sourceDir(sourceId: string, create: boolean) {
    const root = await navigator.storage.getDirectory();
    try {
      const copies = await root.getDirectoryHandle(ROOT, { create });
      return await copies.getDirectoryHandle(entryName(sourceId), { create });
    } catch {
      return null;
    }
  }

  /** `path` is « folder/name »: one folder level, so the file keeps its own name. */
  private async fileHandle(sourceId: string, path: string, create: boolean) {
    const [folder, name] = path.split('/');
    if (!folder || !name) return null;
    const dir = await this.sourceDir(sourceId, create);
    if (!dir) return null;
    try {
      const sub = await dir.getDirectoryHandle(folder, { create });
      return await sub.getFileHandle(name, { create });
    } catch {
      return null;
    }
  }

  async has(sourceId: string, path: string): Promise<boolean> {
    return (await this.fileHandle(sourceId, path, false)) !== null;
  }

  async put(sourceId: string, path: string, file: File): Promise<void> {
    const handle = (await this.fileHandle(sourceId, path, true)) as WritableHandle | null;
    if (!handle) throw new Error(`Cannot create the copy ${path}`);
    const writable = await handle.createWritable();
    await writable.write(file);
    await writable.close();
  }

  async get(sourceId: string, path: string): Promise<File | null> {
    const handle = await this.fileHandle(sourceId, path, false);
    return handle ? handle.getFile() : null;
  }

  async *list(sourceId: string): AsyncIterable<{ path: string; file: File }> {
    const dir = await this.sourceDir(sourceId, false);
    if (!dir) return;
    for await (const [folder, sub] of entriesOf(dir)) {
      if (sub.kind !== 'directory') continue;
      for await (const [name, entry] of entriesOf(sub as FileSystemDirectoryHandle)) {
        if (entry.kind === 'file') {
          yield {
            path: `${folder}/${name}`,
            file: await (entry as FileSystemFileHandle).getFile(),
          };
        }
      }
    }
  }

  async remove(sourceId: string, path: string): Promise<void> {
    // Its folder holds this copy only when it is named after its content; never deleted otherwise
    const [folder, name] = path.split('/');
    const dir = await this.sourceDir(sourceId, false);
    if (!dir || !folder || !name) return;
    try {
      const sub = await dir.getDirectoryHandle(folder);
      await sub.removeEntry(name);
      await dir.removeEntry(folder);
    } catch {
      // Already gone, or the folder still holds another copy
    }
  }

  async removeAll(sourceId: string): Promise<void> {
    const root = await navigator.storage.getDirectory();
    try {
      const copies = await root.getDirectoryHandle(ROOT);
      await copies.removeEntry(entryName(sourceId), { recursive: true });
    } catch {
      // Nothing was copied for this source
    }
  }
}

function entriesOf(dir: FileSystemDirectoryHandle): AsyncIterable<[string, FileSystemHandle]> {
  return (dir as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }).entries();
}

let store: CopyStore | null = null;

/** OPFS when the browser can write files there, IndexedDB otherwise. */
export function copyStore(): CopyStore {
  if (!store) {
    const opfs =
      typeof navigator !== 'undefined' &&
      typeof navigator.storage?.getDirectory === 'function' &&
      typeof FileSystemFileHandle !== 'undefined' &&
      'createWritable' in FileSystemFileHandle.prototype;
    store = opfs ? new OpfsCopyStore() : new IdbCopyStore();
  }
  return store;
}

/** Tests only */
export function setCopyStoreForTests(next: CopyStore | null): void {
  store = next;
}
