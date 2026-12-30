import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import type { Browser, Page } from 'playwright';
import { endAfterCheck } from '@magicians/config/vitest/live-check';
import { beforeAll, expect, it } from 'vite-plus/test';
import { z } from 'zod';
import { serveUnder } from './serve-under.ts';

/** Where `vp run build` writes the static Storybook. */
const BUILT = join(import.meta.dirname, '../storybook-static');
/** The path of a site that the check serves the playground under. */
const PATH = '/ui/playground/';
/** How long a story may take to draw. */
const DRAWS_MS = 10_000;
/** How long all the stories may take, one after another. */
const ALL_DRAW_MS = 5 * 60_000;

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
  endAfterCheck(site.close);
  browser = await chromium.launch();
  endAfterCheck(() => browser.close());
});

/** Opens a page of the browser, which closes after the check. */
async function openPage() {
  const page = await browser.newPage();
  endAfterCheck(() => page.close());
  return page;
}

/** The stories to open of each group, such as Forms: its first one, and its example if it has one. */
async function storiesOfEachGroup() {
  const { entries } = Index.parse(await (await fetch(`${site.url}index.json`)).json());
  const groups = new Map<string, string[]>();
  for (const [id, { title, type }] of Object.entries(entries)) {
    const [group = title, name] = title.split('/');
    const opened = groups.get(group);
    if (type === 'story' && (!opened || name === 'Example')) {
      groups.set(group, [...(opened ?? []), id]);
    }
  }
  return groups;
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
  page.on('requestfailed', (request) => {
    lost.push(`${request.url()} got no answer: ${request.failure()?.errorText}`);
  });
  return lost;
}

/** Opens one story, and expects it drawn whole, with nothing lost. */
async function expectDrawn(id: string) {
  const page = await openPage();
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
  expect({ id, lost, shown, ...drawn }).toEqual({
    id,
    lost: [],
    shown: true,
    failed: false,
    styled: true,
    blankIcons: 0,
  });
  await page.close();
}

/**
 * Must show: under a path of a site, a story of each group and each example draw in a real browser,
 * with the styles and the icons of the build, and no request goes anywhere else.
 */
it(
  'draws a story of each group, and each example, under a path of a site',
  { timeout: ALL_DRAW_MS },
  async () => {
    const groups = await storiesOfEachGroup();
    expect(groups.size).toBeGreaterThan(1);
    // One page at a time: each holds a process of the browser and the whole of Storybook's preview.
    for (const id of [...groups.values()].flat()) {
      await expectDrawn(id);
    }
  },
);

/**
 * Must show: Storybook itself opens there, lists the stories, and shows the one that its address
 * names. The sidebar draws only the rows in its view, and Storybook scrolls the chosen story's row
 * into view only at times. So the window's title names the chosen story, not its row.
 */
it('opens Storybook under a path of a site', async () => {
  const page = await openPage();
  const lost = lostRequests(page);
  await page.goto(`${site.url}?path=/story/menus-example--example`);
  await page.locator('[data-item-id]').first().waitFor({ timeout: DRAWS_MS });
  await expect.poll(() => page.title(), { timeout: DRAWS_MS }).toMatch(/^Menus \/ Example /);
  const story = page.frameLocator('#storybook-preview-iframe');
  await story.getByText('The plum tree').waitFor({ timeout: DRAWS_MS });
  await page.waitForLoadState('networkidle');
  expect(lost).toEqual([]);
});

/** Must show: a story keeps the choice that a person makes in it, and the Controls panel follows. */
it('keeps a choice made in a story', async () => {
  const page = await openPage();
  await page.goto(`${site.url}?path=/story/native-controls-magiciansnativecheckbox--main`);
  const box = page.frameLocator('#storybook-preview-iframe').getByRole('checkbox');
  const control = page.locator('#control-modelValue');
  await control.waitFor({ state: 'attached', timeout: DRAWS_MS });
  await box.waitFor({ timeout: DRAWS_MS });
  const before = await box.isChecked();
  expect(await control.isChecked()).toBe(before);
  await box.click();
  await expect.poll(() => control.isChecked(), { timeout: DRAWS_MS }).toBe(!before);
  expect(await box.isChecked()).toBe(!before);
});
