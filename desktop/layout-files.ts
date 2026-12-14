/**
 * A desktop app's saved layouts, one JSON file each, in a folder of the app's own data. Each file
 * holds the layout's name and the layout as the app keeps it. The file's name is the layout's name
 * in lower case, so one name whatever its case is one file (`app/windowing/saved-layouts.ts`). A
 * save writes the whole file in one step (`json-file.ts`). Scrivener keeps its own layouts in its
 * support folder as `.scrlayout` files (L&L manual 12.3.5, Managing Layouts), and this reads and
 * writes none of them.
 */
import { mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { jsonFile } from './json-file.ts';

/** What a layout's file holds: its name, and the layout, which the app checks as it reads it. */
export interface LayoutFile {
  name: string;
  layout: unknown;
}

/** What ends the name of a layout's file. */
const JSON_FILE = '.json';

const isMissing = (failed: unknown) => Reflect.get(Object(failed), 'code') === 'ENOENT';

/** What a file holds as a layout's, or nothing for a file that is not JSON or names no layout. */
async function layoutIn(file: string): Promise<LayoutFile | undefined> {
  try {
    const { name, layout } = Object(JSON.parse(await readFile(file, 'utf8')));
    return typeof name === 'string' && name.trim() !== '' ? { name, layout } : undefined;
  } catch {
    return undefined;
  }
}

/** The layouts kept in `folder`, which a save makes when it isn't there. */
export function layoutFiles(folder: string) {
  const fileOf = (name: string) =>
    join(folder, `${encodeURIComponent(name.trim().toLowerCase())}${JSON_FILE}`);

  return {
    /**
     * Every layout in the folder, by name. A file that isn't JSON, or names no layout, is none: a
     * person may have changed one by hand. No folder means no layouts saved.
     */
    async list(): Promise<LayoutFile[]> {
      let names: string[];
      try {
        names = await readdir(folder);
      } catch (failed) {
        if (isMissing(failed)) {
          return [];
        }
        throw failed;
      }
      const read = await Promise.all(
        names
          .filter((each) => each.endsWith(JSON_FILE))
          .map((each) => layoutIn(join(folder, each))),
      );
      return read
        .filter((each): each is LayoutFile => each !== undefined)
        .toSorted((one, other) => one.name.localeCompare(other.name));
    },
    /** Saves a layout under a name, in place of any by that name. It throws what stopped it. */
    async save(name: string, layout: unknown): Promise<void> {
      await mkdir(folder, { recursive: true });
      let stopped: unknown;
      await jsonFile(fileOf(name), (why) => (stopped = why)).save({ name: name.trim(), layout });
      if (stopped !== undefined) {
        throw stopped;
      }
    },
    /** Deletes the layout saved under a name. A name with no layout saved deletes nothing. */
    remove: (name: string) => rm(fileOf(name), { force: true }),
  };
}
