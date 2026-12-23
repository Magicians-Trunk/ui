import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';
import { pass } from '../../test/clock.ts';
import { mountInApp } from '../../test/in-app.ts';
import PreviewTabsExample from './PreviewTabsExample.vue';

let page: Awaited<ReturnType<typeof mountInApp>>;
beforeEach(async () => {
  vi.useFakeTimers();
  page = await mountInApp(PreviewTabsExample);
});
afterEach(() => {
  page.unmount();
  vi.useRealTimers();
});

const inList = (name: string) => page.findAll('li button').find((each) => each.text() === name)!;
const tab = (id: string) => page.find(`[data-panel-tab=${id}] [role=tab]`);
const isPreview = (id: string) => tab(id).find('[data-slot=preview-mark]').exists();
async function keepOpen(id: string) {
  await tab(id).trigger('contextmenu');
  await pass();
  return document.body.querySelector<HTMLElement>('[role=menuitem]')!;
}

it('opens a document as a preview, which the next one replaces', async () => {
  await inList('Bees').trigger('click');
  expect(isPreview('bees')).toBe(true);
  expect(page.text()).toContain('Made-up contents of Bees.');
  await inList('The plum tree').trigger('click');
  expect(tab('bees').exists()).toBe(false);
  expect(isPreview('plums')).toBe(true);
});

it('keeps a preview by a double click, in the list or on the tab', async () => {
  await inList('Bees').trigger('click');
  await inList('Bees').trigger('dblclick');
  expect(isPreview('bees')).toBe(false);
  await inList('The plum tree').trigger('click');
  await tab('plums').trigger('dblclick');
  expect(isPreview('plums')).toBe(false);
});

it('keeps a preview from its menu, which says why a normal tab has no need of it', async () => {
  await inList('Bees').trigger('click');
  (await keepOpen('bees')).click();
  await pass();
  expect(isPreview('bees')).toBe(false);
  expect((await keepOpen('bees')).title).toBe('Only a preview tab needs this');
});

it('keeps a preview by the keys that the menu names', async () => {
  await inList('Bees').trigger('click');
  await tab('bees').trigger('keydown', { key: 'Enter' });
  expect(isPreview('bees')).toBe(true);
  await tab('bees').trigger('keydown', { key: 'Enter', ctrlKey: true });
  expect(isPreview('bees')).toBe(false);
});

it('shows and closes a tab, down to the last one', async () => {
  await tab('soil').trigger('mousedown', { button: 0 });
  expect(page.text()).toContain('Made-up contents of Soil notes.');
  while (page.find('[role=tab]').exists()) {
    await page.get('[role=tab]').trigger('keydown', { key: 'Delete' });
  }
  expect(page.text()).toContain('No document is open.');
  await page.get('[role=tablist]').trigger('contextmenu');
  await page.get('ul').trigger('keydown', { key: 'Enter', metaKey: true });
  expect(page.find('[role=tab]').exists()).toBe(false);
});
