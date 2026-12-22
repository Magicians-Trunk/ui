/**
 * Named things a desktop app keeps in a folder of its own data, one JSON file each, such as its
 * saved layouts. Each file holds the thing's name, and the thing under a key of its own, such as
 * `layout`. The file's name is the thing's name in lower case, so one name whatever its case is
 * one file (`app/windowing/saved-layouts.ts`). Each read and write goes through the file layer that
 * the app gives, such as the disk. A save writes the whole file in one step (`json-file.ts`).
 * Scrivener keeps its own layouts in its support folder as `.scrlayout` files (L&L manual 12.3.5,
 * Managing Layouts), and this reads and writes none of them.
 */
import { join } from 'node:path';
import { layoutName } from '../app/windowing/saved-layouts.ts';
import { saveWhole } from './json-file.ts';
import type { FileCalls } from '@magicians/filesystem/file-calls';

/** What a file holds: the thing's name, and the thing, which the app checks as it reads it. */
export interface NamedFile {
  name: string;
  value: unknown;
}

/** What a layout's file holds: its name, and the layout. */
export interface LayoutFile {
  name: string;
  layout: unknown;
}

/** What ends the name of each file. */
const JSON_FILE = '.json';

const isMissing = (failed: unknown) => Reflect.get(Object(failed), 'code') === 'ENOENT';

/** What a file holds under `key`, or nothing for a file that is not JSON or names nothing. */
async function namedIn(
  files: FileCalls,
  file: string,
  key: string,
): Promise<NamedFile | undefined> {
  try {
    const held = Object(JSON.parse(await files.readFile(file, 'utf8')));
    const { name } = held;
    return typeof name === 'string' && layoutName(name).key !== ''
      ? { name, value: Reflect.get(held, key) }
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The named things kept in `folder` of `files`, each under `key` in its file. A save makes the
 * folder.
 */
export function namedFiles(files: FileCalls, folder: string, key: string) {
  const fileOf = (name: string) =>
    join(folder, `${encodeURIComponent(layoutName(name).key)}${JSON_FILE}`);

  return {
    /**
     * Every thing in the folder, by name. A file that isn't JSON, or names nothing, is none: a
     * person may have changed one by hand. No folder means nothing saved.
     */
    async list(): Promise<NamedFile[]> {
      let names: string[];
      try {
        names = await files.readdir(folder);
      } catch (failed) {
        if (isMissing(failed)) {
          return [];
        }
        throw failed;
      }
      const read = await Promise.all(
        names
          .filter((each) => each.endsWith(JSON_FILE))
          .map((each) => namedIn(files, join(folder, each), key)),
      );
      return read
        .filter((each): each is NamedFile => each !== undefined)
        .toSorted((one, other) => one.name.localeCompare(other.name));
    },
    /** Saves a thing under a name, in place of any by that name in any case. It throws what stopped it. */
    async save(name: string, value: unknown): Promise<void> {
      await files.mkdir(folder, { recursive: true });
      await saveWhole(files, fileOf(name), { name: layoutName(name).shown, [key]: value });
    },
    /** Deletes the thing saved under a name. A name with nothing saved deletes nothing. */
    remove: (name: string) => files.rm(fileOf(name), { force: true }),
  };
}

/** A desktop app's saved layouts, one file each in `folder` of `files`, each under `layout`. */
export function layoutFiles(files: FileCalls, folder: string) {
  const named = namedFiles(files, folder, 'layout');
  return {
    ...named,
    /** Every layout in the folder, by name. */
    list: async (): Promise<LayoutFile[]> =>
      (await named.list()).map(({ name, value }) => ({ name, layout: value })),
  };
}
