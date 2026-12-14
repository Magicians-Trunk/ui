import * as fs from 'node:fs';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { FolderSyncError, jsonFile } from './json-file.ts';

// The disk's own calls, through to the real ones, so that each step of a write can be told apart.
// A sync waits on the drive itself, which a busy machine holds up for seconds, so it only notes
// that it was asked for: what a crash leaves behind is up to the order of the steps.
vi.mock(import('node:fs'), async (original) => {
  const real = await original();
  return {
    ...real,
    fsyncSync: vi.fn<typeof real.fsyncSync>(),
    openSync: vi.fn<typeof real.openSync>(real.openSync),
    renameSync: vi.fn<typeof real.renameSync>(real.renameSync),
  };
});
vi.mock(import('node:fs/promises'), async (original) => {
  const real = await original();
  return { ...real, open: vi.fn<typeof real.open>(openUnsynced) };
});

/** The process dying where it stands: nothing after it runs, not even the tidying up. */
function crash() {
  throw new Error('crashed');
}

describe('jsonFile()', () => {
  let folder: string;
  let path: string;
  const failed = vi.fn<(why: unknown) => void>();
  const files = () => readdirSync(folder);
  const kept = () => JSON.parse(readFileSync(path, 'utf8')) as unknown;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'json-file-'));
    path = join(folder, 'layout.json');
    failed.mockReset();
  });
  const platform = process.platform;
  afterEach(() => {
    Object.defineProperty(process, 'platform', { value: platform });
  });

  it('writes before returning, leaving only the file', () => {
    jsonFile(path, failed).saveNow({ now: true });
    expect(kept()).toEqual({ now: true });
    expect(files()).toEqual(['layout.json']);
    expect(failed).not.toHaveBeenCalled();
  });

  it('writes in the background, leaving only the file', async () => {
    await jsonFile(path, failed).save({ later: true });
    expect(kept()).toEqual({ later: true });
    expect(files()).toEqual(['layout.json']);
    expect(failed).not.toHaveBeenCalled();
  });

  it('keeps the newest of two overlapping saves', async () => {
    const file = jsonFile(path, failed);
    await Promise.all([file.save('old'), file.save('new')]);
    expect(kept()).toBe('new');
    expect(files()).toEqual(['layout.json']);
  });

  it('never lets a save in flight land over what quitting wrote', async () => {
    const file = jsonFile(path, failed);
    const saving = file.save('stale');
    file.saveNow('final');
    await saving;
    expect(kept()).toBe('final');
    expect(files()).toEqual(['layout.json']);
  });

  it('syncs the temporary file, puts it in place, then syncs the folder', async () => {
    const real = await vi.importActual<typeof fs>('node:fs');
    const steps: string[] = [];
    const named = new Map<number, string>();
    const open: typeof real.openSync = (...args) => {
      const held = real.openSync(...args);
      named.set(held, String(args[0]));
      return held;
    };
    const sync: typeof real.fsyncSync = (held) => {
      steps.push(`sync ${named.get(held)}`);
    };
    vi.mocked(fs.openSync).mockImplementationOnce(open).mockImplementationOnce(open);
    vi.mocked(fs.fsyncSync).mockImplementationOnce(sync).mockImplementationOnce(sync);
    vi.mocked(fs.renameSync).mockImplementationOnce((from, to) => {
      steps.push(`rename ${String(from)} to ${String(to)}`);
      real.renameSync(from, to);
    });
    jsonFile(path, failed, () => `${path}.saving`).saveNow(1);
    expect(steps).toEqual([
      `sync ${path}.saving`,
      `rename ${path}.saving to ${path}`,
      `sync ${folder}`,
    ]);
  });

  it('leaves the old file whole when the app crashes before the rename, on quit', () => {
    writeFileSync(path, '{"old":true}');
    vi.mocked(fs.renameSync).mockImplementationOnce(() => {
      // The new text is whole and beside the file by now, and the file is not yet touched.
      expect(readFileSync(`${path}.saving`, 'utf8')).toBe('{"new":true}');
      expect(readFileSync(path, 'utf8')).toBe('{"old":true}');
      crash();
    });
    jsonFile(path, failed, () => `${path}.saving`).saveNow({ new: true });
    expect(readFileSync(path, 'utf8')).toBe('{"old":true}');
  });

  it('leaves the old file whole when the app crashes before the rename, in the background', async () => {
    writeFileSync(path, '{"old":true}');
    vi.mocked(fs.renameSync).mockImplementationOnce(() => {
      expect(readFileSync(`${path}.saving`, 'utf8')).toBe('{"new":true}');
      expect(readFileSync(path, 'utf8')).toBe('{"old":true}');
      crash();
    });
    await jsonFile(path, failed, () => `${path}.saving`).save({ new: true });
    expect(readFileSync(path, 'utf8')).toBe('{"old":true}');
  });

  it('says what stopped it, and throws nothing, when the folder is missing', async () => {
    const file = jsonFile(join(folder, 'missing', 'layout.json'), failed);
    expect(() => file.saveNow('x')).not.toThrow();
    await expect(file.save('x')).resolves.toBeUndefined();
    expect(failed.mock.calls).toEqual([
      [expect.objectContaining({ code: 'ENOENT' })],
      [expect.objectContaining({ code: 'ENOENT' })],
    ]);
  });

  it('leaves what was there, and no temporary file, when the rename fails', async () => {
    mkdirSync(path);
    const file = jsonFile(path, failed);
    file.saveNow('x');
    await file.save('x');
    expect(failed).toHaveBeenCalledTimes(2);
    expect(files()).toEqual(['layout.json']);
  });

  it('says the file is saved when only its folder will not sync', async () => {
    const real = await vi.importActual<typeof fs>('node:fs');
    const promises = await import('node:fs/promises');
    const refused = Object.assign(new Error('no room'), { code: 'ENOSPC' });
    const file = jsonFile(path, failed);
    vi.mocked(fs.openSync)
      .mockImplementationOnce(real.openSync)
      .mockImplementationOnce(crashWith(refused));
    file.saveNow('now');
    expect(kept()).toBe('now');
    vi.mocked(promises.open)
      .mockImplementationOnce(openUnsynced)
      .mockImplementationOnce(crashWith(refused));
    await file.save('later');
    expect(kept()).toBe('later');
    const told = failed.mock.calls.map(([why]) => why);
    expect(told).toEqual([expect.any(FolderSyncError), expect.any(FolderSyncError)]);
    expect(
      told.map((why) => [Reflect.get(Object(why), 'message'), Reflect.get(Object(why), 'cause')]),
    ).toEqual([
      [
        `layout.json is saved in ${folder}, but its folder did not sync to the disk: no room.`,
        refused,
      ],
      [
        `layout.json is saved in ${folder}, but its folder did not sync to the disk: no room.`,
        refused,
      ],
    ]);
  });

  it('syncs no folder on Windows, which cannot', async () => {
    Object.defineProperty(process, 'platform', { value: 'win32' });
    const promises = await import('node:fs/promises');
    vi.mocked(fs.openSync).mockClear();
    vi.mocked(promises.open).mockClear();
    const file = jsonFile(path, failed);
    file.saveNow('now');
    await file.save('later');
    expect(kept()).toBe('later');
    expect(vi.mocked(fs.openSync).mock.calls.map(([at]) => at)).not.toContain(folder);
    expect(vi.mocked(promises.open).mock.calls.map(([at]) => at)).not.toContain(folder);
    expect(vi.mocked(fs.openSync)).toHaveBeenCalledOnce();
    expect(vi.mocked(promises.open)).toHaveBeenCalledOnce();
  });
});

/** Opens a file as the system does, with a sync that only says it is done. */
async function openUnsynced(...args: Parameters<typeof import('node:fs/promises').open>) {
  const real = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises');
  return Object.assign(await real.open(...args), { sync: () => Promise.resolve() });
}

/** A disk call that fails with what the system gave. */
function crashWith(failed: Error) {
  return () => {
    throw failed;
  };
}
