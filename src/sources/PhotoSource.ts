import type { SourceKind } from '../library/types';

export interface SourceEntry {
  /** Path relative to the source root, with "/" separators */
  path: string;
  file: File;
}

/**
 * A place photos come from. Every implementation is strictly READ-ONLY (CLAUDE.md rule 1):
 * no write, move or delete call, no 'readwrite' permission.
 */
export interface PhotoSource {
  readonly id: string;
  readonly kind: SourceKind;
  readonly label: string;
  /**
   * Lists photo files (non-photo and hidden files are skipped). Stops quickly when `signal` is
   * aborted, even inside folders without any photo (EV-13).
   */
  listFiles(signal?: AbortSignal): AsyncIterable<SourceEntry>;
  /** Folders that could not be read during the last listFiles() and were skipped (A-02). */
  readonly skippedFolders?: number;
  /** Returns the original file, or null if it is gone or access was not granted. */
  getFile(path: string): Promise<File | null>;
  /** True if the files can be read right now, without asking the user. */
  hasReadAccess(): Promise<boolean>;
  /** False when the place itself cannot be read (drive unplugged, A-B11-02); absent: always is. */
  reachable?(): Promise<boolean>;
  /** Asks the browser for read access again. Must run inside a click handler. */
  requestReadAccess(): Promise<boolean>;
}
