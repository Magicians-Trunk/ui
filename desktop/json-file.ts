/**
 * A file of JSON a desktop app keeps, such as its layout or where its windows were, written whole,
 * through the file layer. The text goes to a temporary file beside it, which then takes the file's
 * place in one step. A crash or a full disk leaves the file as it was, never half of the new one,
 * and a failure leaves no temporary file. A save syncs the temporary file to the disk before the
 * rename, and the folder after it, so a power cut keeps the new file too.
 */
import { randomUUID } from 'node:crypto';
import { basename, dirname } from 'node:path';
import type { FileCalls } from '@magicians/filesystem/file-calls';

/** Says a file is in place, but the code could not sync its folder to the disk after, and why. */
export class FolderSyncError extends Error {}

const folderNotSynced = (file: string, failed: unknown) =>
  new FolderSyncError(
    `${basename(file)} is saved in ${dirname(file)}, but its folder did not sync to the disk: ${String(Reflect.get(Object(failed), 'message'))}.`,
    { cause: failed },
  );

/** Whether the system can sync a folder. Windows can't: it won't open one to sync it. */
const foldersSync = () => process.platform !== 'win32';

/** Opens a file or folder, writes `text` if there is any, and waits until the disk has it. */
async function synced(
  files: FileCalls,
  at: string,
  flags: 'r' | 'w',
  text?: string,
): Promise<void> {
  const held = await files.open(at, flags);
  try {
    if (text !== undefined) {
      await held.writeFile(text);
    }
    await held.sync();
  } finally {
    await held.close();
  }
}

/**
 * Syncs the folder of a file now in place, on a system that can. It rejects with a
 * {@link FolderSyncError}.
 */
async function folderSynced(files: FileCalls, path: string): Promise<void> {
  if (!foldersSync()) {
    return;
  }
  await synced(files, dirname(path), 'r').catch((error: unknown) => {
    throw folderNotSynced(path, error);
  });
}

/** Writes `text` whole at `path`, as {@link saveWhole} does, and throws what stopped it. */
async function writeWhole(files: FileCalls, path: string, text: string): Promise<void> {
  const file = `${path}.${randomUUID()}.tmp`;
  try {
    await synced(files, file, 'w', text);
    await files.rename(file, path);
  } catch (error) {
    // What stopped the save is what its caller hears, not a temporary file that would not go.
    await files.rm(file, { force: true }).catch(() => undefined);
    throw error;
  }
  await folderSynced(files, path);
}

/**
 * The file that keeps a value as JSON, through `files`. One save writes at a time, and the newest
 * lands last. Nothing here throws: what stops a save goes to `failed` as the system gave it, or as
 * a {@link FolderSyncError} when the file is in place and only its folder would not sync.
 *
 * @param files - The file system that holds the file, such as the disk.
 * @param path - The file's path. Its folder must be there.
 * @param failed - Hears what stopped a save.
 */
export function jsonFile(files: FileCalls, path: string, failed: (why: unknown) => void) {
  /** The newest text that no write has taken. */
  let next: string | undefined;
  let writing: Promise<void> | undefined;
  const write = async () => {
    while (next !== undefined) {
      const text = next;
      next = undefined;
      await writeWhole(files, path, text).catch(failed);
    }
    writing = undefined;
  };
  return {
    /**
     * Saves the value as it is now. A save during another's write waits for it, and only the newest
     * of those that wait is written. The promise settles once no save is under way.
     */
    save(value: unknown): Promise<void> {
      next = JSON.stringify(value);
      writing ??= write();
      return writing;
    },
    /**
     * The wait until each save has landed or failed, or nothing when no save is under way. An app
     * holds its quit for it.
     */
    underWay: () => writing,
  };
}

/**
 * Saves a value as JSON at `path` through `files`, in the steps of {@link jsonFile}'s save, and
 * throws what stopped it. A {@link FolderSyncError} says the file is in place, and only its folder
 * would not sync.
 *
 * @param files - The file system that holds the file, such as the disk.
 * @param path - The file's path. Its folder must be there.
 */
export const saveWhole = (files: FileCalls, path: string, value: unknown): Promise<void> =>
  writeWhole(files, path, JSON.stringify(value));
