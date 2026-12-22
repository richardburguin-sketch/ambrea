import { classifyFileName } from '../indexing/formats';
import type { SourceRecord } from '../library/types';
import type { PhotoSource, SourceEntry } from './PhotoSource';

/*
 * Minimal structural types for the File System Access API. Only the read-only members are
 * declared on purpose: createWritable, remove, removeEntry and move are not reachable from here
 * (CLAUDE.md rule 1, checked by UT-06).
 */
type ReadPermission = { mode: 'read' };
export interface ReadOnlyFileHandle {
  readonly kind: 'file';
  readonly name: string;
  getFile(): Promise<File>;
}
export interface ReadOnlyDirectoryHandle {
  readonly kind: 'directory';
  readonly name: string;
  values(): AsyncIterable<ReadOnlyFileHandle | ReadOnlyDirectoryHandle>;
  getDirectoryHandle(name: string): Promise<ReadOnlyDirectoryHandle>;
  getFileHandle(name: string): Promise<ReadOnlyFileHandle>;
  isSameEntry?(other: ReadOnlyDirectoryHandle): Promise<boolean>;
  /** Path of a descendant from this folder, or null (read-only, used for EV-14) */
  resolve?(possibleDescendant: ReadOnlyDirectoryHandle): Promise<string[] | null>;
  queryPermission?(descriptor: ReadPermission): Promise<PermissionState>;
  requestPermission?(descriptor: ReadPermission): Promise<PermissionState>;
}
type DirectoryPicker = (options: {
  mode: 'read';
  id?: string;
  startIn?: string;
}) => Promise<ReadOnlyDirectoryHandle>;

const READ: ReadPermission = { mode: 'read' };

export function supportsDirectoryPicker(win: object = window): boolean {
  return typeof (win as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

/** A folder of the computer or an external drive, opened with showDirectoryPicker (Chrome, Edge). */
export class LocalFolderSource implements PhotoSource {
  readonly kind = 'local-folder' as const;
  readonly id: string;
  readonly label: string;
  readonly handle: ReadOnlyDirectoryHandle;
  skippedFolders = 0;

  constructor(id: string, handle: ReadOnlyDirectoryHandle) {
    this.id = id;
    this.handle = handle;
    this.label = handle.name;
  }

  /** Opens the native folder picker in read-only mode. Returns null if the user cancels. */
  static async pick(win: object = window): Promise<ReadOnlyDirectoryHandle | null> {
    const picker = (win as { showDirectoryPicker: DirectoryPicker }).showDirectoryPicker;
    try {
      return await picker({ mode: 'read', id: 'ambrea-photo-source', startIn: 'pictures' });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return null;
      throw error;
    }
  }

  static fromRecord(record: SourceRecord): LocalFolderSource | null {
    if (record.kind !== 'local-folder' || !record.handle) return null;
    return new LocalFolderSource(record.id, record.handle as unknown as ReadOnlyDirectoryHandle);
  }

  toRecord(): SourceRecord {
    return {
      id: this.id,
      kind: this.kind,
      label: this.label,
      handle: this.handle as unknown as FileSystemDirectoryHandle,
      createdAt: Date.now(),
    };
  }

  async hasReadAccess(): Promise<boolean> {
    if (!this.handle.queryPermission) return true;
    return (await this.handle.queryPermission(READ)) === 'granted';
  }

  async requestReadAccess(): Promise<boolean> {
    if (await this.hasReadAccess()) return true;
    if (!this.handle.requestPermission) return false;
    return (await this.handle.requestPermission(READ)) === 'granted';
  }

  /**
   * False when the folder itself cannot be read: drive unplugged or not opened (A-B11-02). Empty
   * counts too: it had photos, and an unplugged drive can leave an empty folder in its place.
   */
  async reachable(): Promise<boolean> {
    try {
      for await (const entry of this.handle.values()) return Boolean(entry);
      return false;
    } catch {
      return false;
    }
  }

  async *listFiles(signal?: AbortSignal): AsyncIterable<SourceEntry> {
    const counter = { skipped: 0 };
    try {
      yield* walk(this.handle, '', counter, signal);
    } finally {
      this.skippedFolders = counter.skipped;
    }
  }

  async getFile(path: string): Promise<File | null> {
    try {
      const parts = path.split('/');
      const fileName = parts.pop() ?? '';
      let dir = this.handle;
      for (const part of parts) dir = await dir.getDirectoryHandle(part);
      return await (await dir.getFileHandle(fileName)).getFile();
    } catch {
      return null;
    }
  }
}

/**
 * Windows system folders found at the root of a drive: never photos, and reading them fails
 * ("A requested file or directory could not be found"), which stopped the whole analysis (A-02).
 */
const SYSTEM_FOLDERS = new Set([
  '$recycle.bin',
  'system volume information',
  'recycler',
  '$windows.~bt',
  '$windows.~ws',
  'config.msi',
  'windowsapps',
]);

export function isSystemFolder(name: string): boolean {
  return SYSTEM_FOLDERS.has(name.toLowerCase());
}

/** Deeper than any real photo tree: beyond it, a folder is skipped (loop through a mount, a junction…) */
export const MAX_FOLDER_DEPTH = 32;

async function* walk(
  dir: ReadOnlyDirectoryHandle,
  prefix: string,
  counter: { skipped: number },
  signal?: AbortSignal,
): AsyncIterable<SourceEntry> {
  const entries: (ReadOnlyFileHandle | ReadOnlyDirectoryHandle)[] = [];
  try {
    for await (const entry of dir.values()) {
      if (signal?.aborted) return;
      entries.push(entry);
    }
  } catch {
    // Unreadable folder (protected, removed meanwhile): skip it, keep the rest. At the root, the
    // error is raised again: the chosen folder itself cannot be read.
    if (prefix === '') throw new Error('unreadable-source');
    counter.skipped++;
    return;
  }
  for (const entry of entries) {
    if (signal?.aborted) return;
    if (entry.name.startsWith('.')) continue;
    // A name the browser could not decode comes back empty; for a folder, it points to the
    // folder itself and following it never ends (A-J35-05). Skip it; count skipped folders.
    if (entry.name === '') {
      if (entry.kind === 'directory') counter.skipped++;
      continue;
    }
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.kind === 'directory') {
      if (isSystemFolder(entry.name)) continue;
      if (path.split('/').length > MAX_FOLDER_DEPTH) {
        counter.skipped++;
        continue;
      }
      yield* walk(entry, path, counter, signal);
    } else if (classifyFileName(entry.name) !== 'ignored') {
      try {
        yield { path, file: await entry.getFile() };
      } catch {
        // Unreadable file (locked, removed meanwhile): skip it, keep indexing the rest
      }
    }
  }
}
