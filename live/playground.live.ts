import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { z } from 'zod';
import { serveUnder } from './serve-under.ts';

/** Where `vp run build` writes the static Storybook. */
const BUILT = join(import.meta.dirname, '../storybook-static');
/** The path of the documentation site that shows the playground. */
const PATH = '/ui/playground/';
/** How long a story may take to draw. */
const DRAWS_MS = 10_000;

/** What this check reads of Storybook's index: each story, and its title, as `Forms/Example`. */
const Index = z.object({
  entries: z.record(z.string(), z.object({ title: z.string(), type: z.string() })),
});

let site: Awaited<ReturnType<typeof serveUnder>>;
let browser: Browser;

beforeAll(async () => {
  if (!existsSync(join(BUILT, 'index.json'))) {
    throw new Error('There is no build to check. Run `vp run build` first.');
  }
  site = await serveUnder(BUILT, PATH);
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
  await site?.close();
});

/** The first story of each group, such as Forms. */
async function storyOfEachGroup() {
  const { entries } = Index.parse(await (await fetch(`${site.url}index.json`)).json());
  const first = new Map<string, string>();
  for (const [id, { title, type }] of Object.entries(entries)) {
    const [group = title] = title.split('/');
    if (type === 'story' && !first.has(group)) {
      first.set(group, id);
    }
  }
  return first;
}

/** Records each request of a page that fails, or that leaves the path of the playground. */
function lostRequests(page: Page) {
  const lost: string[] = [];
  page.on('request', (request) => {
    if (/^https?:/.test(request.url()) && !request.url().startsWith(site.url)) {
      lost.push(`${request.url()} is outside the playground`);
    }
  });
  page.on('response', (response) => {
    if (!response.ok()) {
      lost.push(`${response.url()} answers ${response.status()}`);
    }
  });
  return lost;
}

/** Opens one story, and expects it drawn whole, with nothing lost. */
async function expectDrawn(group: string, id: string) {
  const page = await browser.newPage();
  const lost = lostRequests(page);
  await page.goto(`${site.url}iframe.html?id=${id}&viewMode=story`);
  const shown = await page
    .waitForSelector('#storybook-root > *, [role=dialog]', { state: 'attached', timeout: DRAWS_MS })
    .then(
      () => true,
      () => false,
    );
  await page.waitForLoadState('networkidle');
  const drawn = await page.evaluate(() => ({
    failed: document.body.classList.contains('sb-show-errordisplay'),
    styled: getComputedStyle(document.documentElement).getPropertyValue('--ui-primary') !== '',
    blankIcons: [...document.querySelectorAll('.iconify')].filter(
      (icon) => getComputedStyle(icon).maskImage === 'none' && icon.childElementCount === 0,
    ).length,
  }));
  expect({ group, lost, shown, ...drawn }).toEqual({
    group,
    lost: [],
    shown: true,
    failed: false,
    styled: true,
    blankIcons: 0,
  });
  await page.close();
}

/**
 * Must show: under a path of a site, a story of each group draws in a real browser, with the styles
 * and the icons of the build, and no request goes anywhere else.
 */
it('draws a story of each group under a path of a site', async () => {
  const groups = await storyOfEachGroup();
  expect(groups.size).toBeGreaterThan(1);
  await Promise.all([...groups].map(([group, id]) => expectDrawn(group, id)));
});

/** Must show: Storybook itself opens there, lists the stories, and shows one. */
it('opens Storybook under a path of a site', async () => {
  const page = await browser.newPage();
  const lost = lostRequests(page);
  await page.goto(`${site.url}?path=/story/menus-example--example`);
  await page.waitForSelector('[data-item-id="menus-example--example"]', { timeout: DRAWS_MS });
  const story = page.frameLocator('#storybook-preview-iframe');
  await story.getByText('The plum tree').waitFor({ timeout: DRAWS_MS });
  expect(lost).toEqual([]);
  await page.close();
});
