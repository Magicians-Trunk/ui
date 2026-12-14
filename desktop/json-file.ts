/**
 * A file of JSON a desktop app keeps, such as its layout or where its windows were, written whole.
 * The text goes to a temporary file beside it. The code syncs that file to the disk, and then it
 * takes the file's place in one step. The code syncs the folder after, so the new name lasts too.
 * A crash, a power cut or a full disk leaves the file as it was, never half of the new one, and a
 * failure leaves no temporary file.
 */
import { randomUUID } from 'node:crypto';
import { closeSync, fsyncSync, openSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { open, rm } from 'node:fs/promises';
import { basename, dirname } from 'node:path';

/** Says a file is in place, but the code could not sync its folder to the disk after, and why. */
export class FolderSyncError extends Error {}

const folderNotSynced = (file: string, failed: unknown) =>
  new FolderSyncError(
    `${basename(file)} is saved in ${dirname(file)}, but its folder did not sync to the disk: ${String(Reflect.get(Object(failed), 'message'))}.`,
    { cause: failed },
  );

/** Whether the system can sync a folder. Windows can't: it won't open one to sync it. */
const foldersSync = () => process.platform !== 'win32';

/** Opens a file or folder, writes `text` if there is any, and holds on until the disk has it. */
function syncedNow(at: string, flags: string, text?: string): void {
  const held = openSync(at, flags);
  try {
    if (text !== undefined) {
      writeFileSync(held, text);
    }
    fsyncSync(held);
  } finally {
    closeSync(held);
  }
}

/** Like `syncedNow`, without holding up the process while the disk works. */
async function synced(at: string, flags: string, text?: string): Promise<void> {
  const held = await open(at, flags);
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
 * The file that keeps a value as JSON. Only the newest save lands. Nothing here throws: what
 * stops a save goes to `failed` as the system gave it, or as a {@link FolderSyncError} when the
 * file is in place and only its folder would not sync.
 *
 * @param path - The file's path. Its folder must be there.
 * @param failed - Hears what stopped a save.
 * @param temporary - Names a save's temporary file, in the file's folder: one of each save's own
 *   by default, which saves that overlap need.
 */
export function jsonFile(
  path: string,
  failed: (why: unknown) => void,
  temporary = () => `${path}.${randomUUID()}.tmp`,
) {
  let latest = 0;
  return {
    /** Saves in the background, without holding up the process while the disk works. */
    async save(value: unknown): Promise<void> {
      const text = JSON.stringify(value);
      latest += 1;
      const mine = latest;
      const file = temporary();
      try {
        await synced(file, 'w', text);
        if (mine !== latest) {
          await rm(file, { force: true });
          return;
        }
        // Synchronous, so no newer save can land between the check above and the rename.
        renameSync(file, path);
      } catch (error) {
        await rm(file, { force: true });
        failed(error);
        return;
      }
      if (!foldersSync()) {
        return;
      }
      await synced(dirname(path), 'r').catch((error: unknown) =>
        failed(folderNotSynced(path, error)),
      );
    },
    /** Saves before it returns, for when the app is about to quit or a window to close. */
    saveNow(value: unknown): void {
      latest += 1;
      const file = temporary();
      try {
        syncedNow(file, 'w', JSON.stringify(value));
        renameSync(file, path);
      } catch (error) {
        rmSync(file, { force: true });
        failed(error);
        return;
      }
      if (!foldersSync()) {
        return;
      }
      try {
        syncedNow(dirname(path), 'r');
      } catch (error) {
        failed(folderNotSynced(path, error));
      }
    },
  };
}
