import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';
import { layoutFiles } from './layout-files.ts';

describe('layoutFiles()', () => {
  let place: string;
  let folder: string;

  beforeEach(() => {
    place = mkdtempSync(join(tmpdir(), 'layout-files-'));
    folder = join(place, 'layouts');
  });
  afterEach(() => rmSync(place, { recursive: true, force: true }));

  it('lists none before the first save, which makes the folder', async () => {
    const layouts = layoutFiles(folder);
    expect(await layouts.list()).toEqual([]);
    await layouts.save(' Writing ', { root: 'one' });
    expect(readdirSync(folder)).toEqual(['writing.json']);
    expect(await layouts.list()).toEqual([{ name: 'Writing', layout: { root: 'one' } }]);
  });

  it('keeps one file for each name whatever its case, listed by name', async () => {
    const layouts = layoutFiles(folder);
    await layouts.save('Writing', { root: 'one' });
    await layouts.save('Reading/Notes', { root: 'two' });
    await layouts.save('WRITING', { root: 'three' });
    expect(readdirSync(folder).toSorted()).toEqual(['reading%2Fnotes.json', 'writing.json']);
    expect(await layouts.list()).toEqual([
      { name: 'Reading/Notes', layout: { root: 'two' } },
      { name: 'WRITING', layout: { root: 'three' } },
    ]);
    await layouts.remove('writing');
    await layouts.remove('Gone');
    expect(await layouts.list()).toEqual([{ name: 'Reading/Notes', layout: { root: 'two' } }]);
  });

  it('leaves out a file that is not a layout', async () => {
    mkdirSync(folder);
    writeFileSync(join(folder, 'broken.json'), '{');
    writeFileSync(join(folder, 'nameless.json'), JSON.stringify({ name: ' ', layout: {} }));
    writeFileSync(join(folder, 'notes.txt'), JSON.stringify({ name: 'Notes', layout: {} }));
    expect(await layoutFiles(folder).list()).toEqual([]);
  });

  it('throws what stops a list or a save', async () => {
    writeFileSync(folder, '');
    await expect(layoutFiles(folder).list()).rejects.toMatchObject({ code: 'ENOTDIR' });
    rmSync(folder);
    // A folder where the layout's file goes: the save can't put the file in its place.
    mkdirSync(join(folder, 'writing.json', 'inside'), { recursive: true });
    await expect(layoutFiles(folder).save('Writing', {})).rejects.toBeInstanceOf(Error);
    expect(readdirSync(folder)).toEqual(['writing.json']);
  });
});
