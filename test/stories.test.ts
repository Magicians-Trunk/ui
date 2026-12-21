// @vitest-environment node
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildIndex } from 'storybook/internal/core-server';
import { expect, it } from 'vitest';

const inPackage = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));

/** The components that an app can import, each by its path. The others serve only one of these. */
const exported = readdirSync(inPackage('app'), { recursive: true, encoding: 'utf8' })
  .map((path) => path.replaceAll('\\', '/'))
  .filter((path) => /(?:^|\/)Magic[^/]*\.vue$/.test(path))
  .map((path) => `./app/${path}`);

it('gives every exported component a story, as Storybook indexes them', async () => {
  const { entries } = await buildIndex({ configDir: inPackage('.storybook') });
  const shown = new Set(
    Object.values(entries).flatMap((entry) =>
      entry.type === 'story' && entry.componentPath ? [entry.componentPath] : [],
    ),
  );
  expect(exported.filter((path) => !shown.has(path))).toEqual([]);
});
