import { memoryFileSystem } from '@magicians/filesystem/memory';
import { beforeEach, describe, expect, it } from 'vite-plus/test';
import { layoutFiles, namedFiles } from './layout-files.ts';
import type { FileCalls } from '@magicians/filesystem/file-calls';

describe('layoutFiles()', () => {
  const folder = '/data/layouts';
  let files: FileCalls;

  beforeEach(() => {
    files = memoryFileSystem({ '/data': null }).promises;
  });

  it('lists none before the first save, which makes the folder', async () => {
    const layouts = layoutFiles(files, folder);
    expect(await layouts.list()).toEqual([]);
    await layouts.save(' Writing ', { root: 'one' });
    expect(await files.readdir(folder)).toEqual(['writing.json']);
    expect(await layouts.list()).toEqual([{ name: 'Writing', layout: { root: 'one' } }]);
  });

  it('keeps one file for each name whatever its case, listed by name', async () => {
    const layouts = layoutFiles(files, folder);
    await layouts.save('Writing', { root: 'one' });
    await layouts.save('Reading/Notes', { root: 'two' });
    await layouts.save('WRITING', { root: 'three' });
    expect((await files.readdir(folder)).toSorted()).toEqual([
      'reading%2Fnotes.json',
      'writing.json',
    ]);
    expect(await layouts.list()).toEqual([
      { name: 'Reading/Notes', layout: { root: 'two' } },
      { name: 'WRITING', layout: { root: 'three' } },
    ]);
    await layouts.remove('writing');
    await layouts.remove('Gone');
    expect(await layouts.list()).toEqual([{ name: 'Reading/Notes', layout: { root: 'two' } }]);
  });

  it('leaves out a file that is not a layout', async () => {
    await files.mkdir(folder);
    await files.writeFile(`${folder}/broken.json`, '{');
    await files.writeFile(`${folder}/nameless.json`, JSON.stringify({ name: ' ', layout: {} }));
    await files.writeFile(`${folder}/notes.txt`, JSON.stringify({ name: 'Notes', layout: {} }));
    expect(await layoutFiles(files, folder).list()).toEqual([]);
  });

  it('throws what stops a list or a save', async () => {
    await files.writeFile(folder, '');
    await expect(layoutFiles(files, folder).list()).rejects.toMatchObject({ code: 'ENOTDIR' });
    await files.rm(folder);
    // A folder where the layout's file goes: the save can't put the file in its place.
    await files.mkdir(`${folder}/writing.json/inside`, { recursive: true });
    await expect(layoutFiles(files, folder).save('Writing', {})).rejects.toBeInstanceOf(Error);
    expect(await files.readdir(folder)).toEqual(['writing.json']);
  });

  it('keeps another kind of thing under its own key, named inside its file', async () => {
    const presets = namedFiles(files, folder, 'preset');
    await presets.save('50%', { size: 1 });
    expect(await files.readdir(folder)).toEqual(['50%25.json']);
    expect(await presets.list()).toEqual([{ name: '50%', value: { size: 1 } }]);
  });
});
