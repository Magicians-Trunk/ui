import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { memoryFileSystem } from '@magicians/filesystem/memory';
import { FolderSyncError, jsonFile, saveWhole } from './json-file.ts';
import type { FileCalls } from '@magicians/filesystem/file-calls';

const folder = '/data';
const path = `${folder}/layout.json`;
const platform = process.platform;

/** The name of a path in `steps`: `temporary` for a save's temporary file. */
const nameOf = (at: string) => (at.endsWith('.tmp') ? 'temporary' : at);

/**
 * A file system in memory with the folder `/data`. Each sync and rename goes in `steps`, `refuse`
 * makes the next open of a path fail, and `rename` is a rename that a test can stop or hold.
 */
function noted() {
  const { promises } = memoryFileSystem({ [folder]: null });
  const steps: string[] = [];
  const refusals = new Map<string, Error>();
  const rename = vi.fn<FileCalls['rename']>(async (from, to) => {
    steps.push(`rename ${nameOf(from)} to ${to}`);
    await promises.rename(from, to);
  });
  const files: FileCalls = Object.assign(Object.create(promises), {
    open: async (at: string, flags: 'r' | 'w') => {
      const refused = refusals.get(at);
      if (refused) {
        refusals.delete(at);
        throw refused;
      }
      const held = await promises.open(at, flags);
      return { ...held, sync: async () => void steps.push(`sync ${nameOf(at)}`) };
    },
    rename,
  });
  const text = () => promises.readFile(path, 'utf8');
  return {
    files,
    steps,
    refuse: (at: string, why: Error) => refusals.set(at, why),
    rename,
    names: () => promises.readdir(folder),
    text,
    kept: async (): Promise<unknown> => JSON.parse(await text()),
  };
}

afterEach(() => {
  Object.defineProperty(process, 'platform', { value: platform });
});

describe('jsonFile()', () => {
  const failed = vi.fn<(why: unknown) => void>();
  let disk: ReturnType<typeof noted>;

  beforeEach(() => {
    failed.mockReset();
    disk = noted();
  });

  it('leaves only the file', async () => {
    await jsonFile(disk.files, path, failed).save({ kept: true });
    expect(await disk.kept()).toEqual({ kept: true });
    expect(await disk.names()).toEqual(['layout.json']);
    expect(failed).not.toHaveBeenCalled();
  });

  it('syncs the temporary file, puts it in place, then syncs the folder', async () => {
    await jsonFile(disk.files, path, failed).save(1);
    expect(disk.steps).toEqual(['sync temporary', `rename temporary to ${path}`, `sync ${folder}`]);
  });

  it('lands the newest last when saves overlap, and skips those between', async () => {
    const renaming = Promise.withResolvers<void>();
    const released = Promise.withResolvers<void>();
    const place = disk.rename.getMockImplementation()!;
    disk.rename.mockImplementationOnce(async (from, to) => {
      renaming.resolve();
      await released.promise;
      await place(from, to);
    });
    const file = jsonFile(disk.files, path, failed);
    const first = file.save('first');
    // The first save is at its rename, the last step that could put an old text over a new one.
    await renaming.promise;
    const others = [file.save('between'), file.save('newest')];
    expect(disk.rename).toHaveBeenCalledOnce();
    released.resolve();
    await Promise.all([first, ...others]);
    expect(await disk.kept()).toBe('newest');
    expect(await disk.names()).toEqual(['layout.json']);
    expect(disk.rename).toHaveBeenCalledTimes(2);
  });

  it('saves a value as it was when the save was asked', async () => {
    const value = { open: 1 };
    const saving = jsonFile(disk.files, path, failed).save(value);
    value.open = 2;
    await saving;
    expect(await disk.kept()).toEqual({ open: 1 });
  });

  it('says a save is under way until the newest has landed and its folder has synced', async () => {
    const file = jsonFile(disk.files, path, failed);
    expect(file.underWay()).toBeUndefined();
    void file.save('old');
    void file.save('new');
    await file.underWay();
    expect(await disk.kept()).toBe('new');
    expect(disk.steps.at(-1)).toBe(`sync ${folder}`);
    expect(file.underWay()).toBeUndefined();
  });

  it('leaves the old file whole when a save stops before the rename', async () => {
    await disk.files.writeFile(path, '{"old":true}');
    const seen = { temporary: '', file: '' };
    disk.rename.mockImplementationOnce(async (from) => {
      seen.temporary = await disk.files.readFile(from, 'utf8');
      seen.file = await disk.text();
      throw new Error('crashed');
    });
    await jsonFile(disk.files, path, failed).save({ new: true });
    // The new text was whole beside the file by then, and the file was not yet touched.
    expect(seen).toEqual({ temporary: '{"new":true}', file: '{"old":true}' });
    expect(await disk.text()).toBe('{"old":true}');
    expect(failed).toHaveBeenCalledWith(expect.objectContaining({ message: 'crashed' }));
    expect(await disk.names()).toEqual(['layout.json']);
  });

  it('says what stopped it, throws nothing, and ends, when the folder is missing', async () => {
    const file = jsonFile(disk.files, `${folder}/missing/layout.json`, failed);
    await expect(file.save('x')).resolves.toBeUndefined();
    expect(failed.mock.calls).toEqual([[expect.objectContaining({ code: 'ENOENT' })]]);
    expect(file.underWay()).toBeUndefined();
  });

  it('says what stopped the save, not that its temporary file would not go', async () => {
    disk.rename.mockRejectedValueOnce(new Error('crashed'));
    vi.spyOn(disk.files, 'rm').mockRejectedValueOnce(new Error('busy'));
    await expect(jsonFile(disk.files, path, failed).save('x')).resolves.toBeUndefined();
    expect(failed.mock.calls).toEqual([[expect.objectContaining({ message: 'crashed' })]]);
  });

  it('writes the next save after one that failed', async () => {
    disk.rename.mockRejectedValueOnce(new Error('crashed'));
    const file = jsonFile(disk.files, path, failed);
    await Promise.all([file.save('old'), file.save('new')]);
    expect(failed).toHaveBeenCalledOnce();
    expect(await disk.kept()).toBe('new');
  });

  it('leaves what was there, and no temporary file, when the rename fails', async () => {
    await disk.files.mkdir(path);
    await jsonFile(disk.files, path, failed).save('x');
    expect(failed).toHaveBeenCalledOnce();
    expect(await disk.names()).toEqual(['layout.json']);
    expect((await disk.files.stat(path)).isDirectory()).toBe(true);
  });

  it('says the file is saved when only its folder will not sync', async () => {
    const refused = Object.assign(new Error('no room'), { code: 'ENOSPC' });
    disk.refuse(folder, refused);
    await jsonFile(disk.files, path, failed).save('later');
    expect(await disk.kept()).toBe('later');
    expect(failed).toHaveBeenCalledOnce();
    const told = failed.mock.lastCall?.[0];
    expect(told).toBeInstanceOf(FolderSyncError);
    expect(told).toMatchObject({
      message: `layout.json is saved in ${folder}, but its folder did not sync to the disk: no room.`,
      cause: refused,
    });
  });

  it('syncs no folder on Windows, which cannot', async () => {
    Object.defineProperty(process, 'platform', { value: 'win32' });
    await jsonFile(disk.files, path, failed).save('later');
    expect(await disk.kept()).toBe('later');
    expect(disk.steps).toEqual(['sync temporary', `rename temporary to ${path}`]);
  });
});

describe('saveWhole()', () => {
  let disk: ReturnType<typeof noted>;
  let files: FileCalls;

  beforeEach(() => {
    disk = noted();
    files = disk.files;
  });

  it('syncs the temporary file, puts it in place, then syncs the folder', async () => {
    await saveWhole(files, path, { saved: true });
    expect(await disk.kept()).toEqual({ saved: true });
    expect(await disk.names()).toEqual(['layout.json']);
    expect(disk.steps).toEqual(['sync temporary', `rename temporary to ${path}`, `sync ${folder}`]);
  });

  it('throws what stopped it, and leaves what was there and no temporary file', async () => {
    await files.mkdir(path);
    await expect(saveWhole(files, path, 'x')).rejects.toBeInstanceOf(Error);
    expect(await disk.names()).toEqual(['layout.json']);
    expect((await files.stat(path)).isDirectory()).toBe(true);
  });

  it('says the file is saved when only its folder will not sync', async () => {
    const refused = Object.assign(new Error('no room'), { code: 'ENOSPC' });
    disk.refuse(folder, refused);
    const failed = await saveWhole(files, path, 'later').catch((why: unknown) => why);
    expect(failed).toBeInstanceOf(FolderSyncError);
    expect(failed).toMatchObject({
      message: `layout.json is saved in ${folder}, but its folder did not sync to the disk: no room.`,
      cause: refused,
    });
    expect(await disk.kept()).toBe('later');
  });

  it('syncs no folder on Windows, which cannot', async () => {
    Object.defineProperty(process, 'platform', { value: 'win32' });
    await saveWhole(files, path, 'now');
    expect(disk.steps).toEqual(['sync temporary', `rename temporary to ${path}`]);
  });
});
