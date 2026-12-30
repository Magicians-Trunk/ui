import { mediaQueryList } from '@magicians/config/vitest/media-query';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import MagiciansReader from './MagiciansReader.vue';
import { BASE_REM, metrics } from '../windowing/sizes.ts';

let wideNow = true;
vi.stubGlobal('matchMedia', (query: string) => mediaQueryList(query, wideNow));
vi.stubGlobal('innerWidth', 1600);
vi.stubGlobal('innerHeight', 900);

const PAGES = {
  label: 'Pages',
  shows: 'Shows the list of pages',
  says: 'Brings back Pages',
  said: 'the pages',
};
const CONTENTS = {
  label: 'On this page',
  shows: 'Shows the headings of the page',
  says: 'Brings back On this page',
  said: 'the headings',
};

/** A reader of made-up pages, with or without the page's headings beside it. */
async function readerOf(props: Record<string, unknown>, contents = true) {
  const reader = await mountSuspended(MagiciansReader, {
    attachTo: document.body,
    props: {
      name: 'Help',
      pagesPanel: PAGES,
      page: 'Compiling',
      pageShows: 'Shows Compiling',
      ...props,
    },
    slots: {
      'title-bar': () => h('button', { 'data-control': '' }, 'Search'),
      pages: () => h('p', 'the list of pages'),
      default: () => h('article', 'the page'),
      ...(contents ? { contents: () => h('p', 'the headings') } : {}),
    },
  });
  await flushPromises();
  return reader;
}

/** How wide the reader draws Pages, in pixels. */
const pagesWidth = (reader: Awaited<ReturnType<typeof readerOf>>) =>
  Number.parseFloat(reader.find('[data-group=pages]').attributes('style')!.split('width: ')[1]!);

/** What the panel slid over the window holds, or nothing while none is. */
const drawer = () => document.querySelector('[role=dialog]')?.textContent ?? '';
/** Whether that panel leaves the title bar uncovered. */
const underTitleBar = () =>
  document.querySelector('[role=dialog]')!.classList.contains('top-(--windowing-row)');

afterEach(() => {
  wideNow = true;
  document.body.replaceChildren();
});

describe('MagiciansReader', () => {
  it('puts its title bar on top, Pages beside the page, and the page’s headings beyond it', async () => {
    const reader = await readerOf({ contentsPanel: CONTENTS });
    const bar = reader.find('[data-slot=title-bar]');
    expect(bar.text()).toContain('Help');
    expect(bar.find('[data-control]').exists()).toBe(true);
    expect(bar.classes()).not.toContain('ps-[calc(var(--window-lights)+0.5rem)]');
    expect(reader.find('[role=navigation]').text()).toContain('the list of pages');
    expect(reader.find('[role=main]').text()).toContain('the page');
    const headings = reader.find('[role=complementary]');
    expect(headings.attributes('aria-label')).toBe('On this page');
    expect(headings.text()).toContain('the headings');
    const tabs = reader.findAll('[role=tab]').map((each) => each.text());
    expect(tabs).toEqual(['Pages', 'Compiling', 'On this page']);
    const said = reader.findAll('[role=tab]').map((each) => each.attributes('title'));
    expect(said).toEqual([
      'Shows the list of pages',
      'Shows Compiling',
      'Shows the headings of the page',
    ]);
    const top = (group: string) => reader.find(`[data-group=${group}]`).attributes('style');
    // Every group stands under the title bar, one tab row high.
    const row = `top: ${metrics.row * BASE_REM}px`;
    expect([top('pages'), top('page'), top('contents')].every((each) => each!.includes(row))).toBe(
      true,
    );
    const sashes = reader.findAll('[role=separator]').map((each) => each.attributes('aria-label'));
    expect(sashes.join(' ')).toContain('Pages');
    expect(sashes.join(' ')).toContain('On this page');
  });

  it('draws its name itself where the window gives one, and leaves the window’s buttons their room', async () => {
    const reader = await mountSuspended(MagiciansReader, {
      props: {
        name: 'Docs',
        pagesPanel: PAGES,
        page: 'Compiling',
        pageShows: 'Shows Compiling',
        inset: true,
      },
      slots: {
        name: () => h('a', { href: '/' }, 'Docs'),
        pages: () => h('p', 'the list of pages'),
        default: () => h('article', 'the page'),
      },
    });
    const bar = reader.find('[data-slot=title-bar]');
    expect(bar.find('a[href="/"]').text()).toBe('Docs');
    expect(bar.classes()).toContain('ps-[calc(var(--window-lights)+0.5rem)]');
    expect(reader.find('[role=complementary]').exists()).toBe(false);
  });

  it('shows a tab for each open page, and says which one the person chose or closed', async () => {
    const reader = await readerOf({
      openPages: {
        label: 'Open pages',
        active: 'formats',
        tabs: [
          { id: 'compiling', title: 'Compiling' },
          { id: 'formats', title: 'Formats', closable: true },
        ],
      },
    });
    const bar = reader.find('[role=tablist][aria-label="Open pages"]');
    const [compiling, formats] = bar.findAll('[role=tab]');
    expect([compiling!.text(), formats!.text()]).toEqual(['Compiling', 'Formats']);
    expect(formats!.attributes('aria-selected')).toBe('true');
    await formats!.trigger('keydown', { key: 'Delete' });
    await formats!.trigger('keydown', { key: 'Home' });
    expect(reader.emitted('close')).toEqual([['formats']]);
    expect(reader.emitted('activate')).toEqual([['compiling']]);
  });

  it('gives the room of the headings to a page that has none, and moves nothing else', async () => {
    const reader = await readerOf({ contentsPanel: CONTENTS });
    const width = (group: string) =>
      Number.parseFloat(
        reader.find(`[data-group=${group}]`).attributes('style')!.split('width: ')[1]!,
      );
    const widths = () => ({ page: width('page'), pages: width('pages') });
    const before = { ...widths(), contents: width('contents') };
    await reader.setProps({ contentsPanel: undefined });
    expect(reader.find('[role=complementary]').exists()).toBe(false);
    expect(reader.findAll('[role=separator]')).toHaveLength(1);
    expect(width('pages')).toBe(before.pages);
    expect(width('page')).toBeGreaterThanOrEqual(before.page + before.contents);
    await reader.setProps({ contentsPanel: CONTENTS });
    expect({ ...widths(), contents: width('contents') }).toEqual(before);
  });

  it('has the page fill the window with no scripts, which measure it, and hides On this page there', async () => {
    const reader = await readerOf({ contentsPanel: CONTENTS });
    expect(reader.find('[role=main]').classes()).toEqual(
      expect.arrayContaining(['noscript:right-0!', 'noscript:w-auto!', 'noscript:bottom-0!']),
    );
    expect(reader.find('[role=complementary]').classes()).toContain('noscript:hidden!');
  });

  it('keeps Pages at its width from a first page with no headings to one with its panel', async () => {
    const reader = await readerOf({});
    const before = pagesWidth(reader);
    await reader.setProps({ contentsPanel: CONTENTS });
    expect(reader.find('[role=complementary]').text()).toContain('the headings');
    expect(pagesWidth(reader)).toBe(before);
  });

  it('moves the sash between Pages and the page', async () => {
    const reader = await readerOf({ contentsPanel: CONTENTS });
    const before = pagesWidth(reader);
    const [sash] = reader.findAllComponents({ name: 'MagiciansPaneEdge' });
    sash!.vm.$emit('start');
    sash!.vm.$emit('move', 40);
    sash!.vm.$emit('end');
    await flushPromises();
    expect(pagesWidth(reader)).toBe(before + 40);
  });

  it('moves the sash between Pages and the page with the arrow keys', async () => {
    const reader = await readerOf({ contentsPanel: CONTENTS });
    const before = pagesWidth(reader);
    const [sash] = reader.findAll('[role=separator]');
    await sash!.trigger('keydown', { key: 'ArrowRight' });
    expect(pagesWidth(reader)).toBe(before + metrics.step * BASE_REM);
    await sash!.trigger('keydown', { key: 'ArrowLeft' });
    expect(pagesWidth(reader)).toBe(before);
  });

  it('folds each panel to its strip from its header, and brings it back from the strip', async () => {
    const reader = await readerOf({ contentsPanel: CONTENTS });
    const folded = () =>
      reader
        .findAll('[data-group]')
        .map((each) => [each.attributes('data-group'), each.attributes('data-collapsed')]);
    for (const each of reader.findAll('button[title="Collapses this to a strip"]')) {
      await each.trigger('click');
    }
    await flushPromises();
    expect(folded()).toEqual([
      ['pages', 'true'],
      ['page', 'false'],
      ['contents', 'true'],
    ]);
    await reader.find('button[title="Brings back Pages"]').trigger('click');
    await reader.find('button[title="Brings back On this page"]').trigger('click');
    await flushPromises();
    expect(folded()).toEqual([
      ['pages', 'false'],
      ['page', 'false'],
      ['contents', 'false'],
    ]);
  });

  it('slides a panel over a narrow window from its strip, one at a time, and sends it away', async () => {
    wideNow = false;
    const reader = await readerOf({ contentsPanel: CONTENTS });
    await reader.find('button[title="Brings back Pages"]').trigger('click');
    await flushPromises();
    expect(drawer()).toContain('the list of pages');
    // It starts under the title bar, so the window's own buttons stay in reach.
    expect(underTitleBar()).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    await reader.find('button[title="Brings back On this page"]').trigger('click');
    await flushPromises();
    expect(drawer()).toContain('the headings');
    expect(underTitleBar()).toBe(true);
    expect(drawer()).not.toContain('the list of pages');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    expect(drawer()).toBe('');
    // A page picked in a panel slid over the window sends the panel away, so the page shows.
    await reader.find('button[title="Brings back Pages"]').trigger('click');
    await flushPromises();
    expect(drawer()).toContain('the list of pages');
    await reader.setProps({ page: 'Formats' });
    await flushPromises();
    expect(drawer()).toBe('');
  });
});
