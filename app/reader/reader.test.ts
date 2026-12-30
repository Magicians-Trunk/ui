import { mediaQueryList } from '@magicians/config/vitest/media-query';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import MagiciansReader from './MagiciansReader.vue';
import type { ReaderPanel } from './MagiciansReader.vue';
import { BASE_REM, metrics } from '../windowing/sizes.ts';

let wideNow = true;
/** A window of 1600 by 900 pixels. */
function stubWindow() {
  vi.stubGlobal('matchMedia', (query: string) => mediaQueryList(query, wideNow));
  vi.stubGlobal('innerWidth', 1600);
  vi.stubGlobal('innerHeight', 900);
}
stubWindow();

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

/** The readers that a test opened, which close after it. */
const open: { unmount: () => void }[] = [];
/** Waits until what moves the panels has loaded, which the reader asks for only where some do. */
async function movesLoaded() {
  await Promise.all([import('./ReaderPanelTabs.vue'), import('./ReaderDrag.vue')]);
  await flushPromises();
}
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
      panel: ({ id }: { id: string }) => h('p', `what ${id} holds`),
    },
  });
  open.push(reader);
  await movesLoaded();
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

/** A press of the main button at a point of the window. */
const at = (x: number, y: number) => ({ button: 0, clientX: x, clientY: y, pointerId: 1 });

/** Drags what `from` is on to a point of the window. */
async function drags(from: Element, [x, y]: [number, number], drop = true) {
  from.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, ...at(0, 0) }));
  from.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, ...at(x, y) }));
  await flushPromises();
  if (drop) {
    from.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, ...at(x, y) }));
    await flushPromises();
  }
}

/** What the window says a drop does here. */
const dropSays = () => document.querySelector('[data-testid=panel-drop]')!.textContent;

afterEach(() => {
  wideNow = true;
  for (const reader of open.splice(0)) {
    reader.unmount();
  }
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
    const strip = (name: string) => reader.find(`button[title="Brings back ${name}"]`);
    expect(document.activeElement).toBe(strip('Pages').element);
    await strip('On this page').trigger('click');
    await flushPromises();
    expect(drawer()).toContain('the headings');
    expect(underTitleBar()).toBe(true);
    expect(drawer()).not.toContain('the list of pages');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    expect(drawer()).toBe('');
    expect(document.activeElement).toBe(strip('On this page').element);
    // A page picked in a panel slid over the window sends the panel away, so the page shows.
    await reader.find('button[title="Brings back Pages"]').trigger('click');
    await flushPromises();
    expect(drawer()).toContain('the list of pages');
    await reader.setProps({ page: 'Formats' });
    await flushPromises();
    expect(drawer()).toBe('');
  });

  describe('with panels of the page’s own', () => {
    const DOWNLOAD: ReaderPanel = {
      id: 'download',
      place: 'side',
      label: 'Download',
      shows: 'Shows the downloads',
      says: 'Brings back Download',
      said: 'the downloads',
    };
    const TOOLS: ReaderPanel = {
      id: 'tools',
      place: 'bottom',
      folded: true,
      label: 'Tools',
      shows: 'Shows the tools',
      says: 'Brings back Tools',
      said: 'the tools',
    };
    type Reader = Awaited<ReturnType<typeof readerOf>>;
    const groups = (reader: Reader) =>
      reader
        .findAll('[data-group]')
        .map((each) => [each.attributes('aria-label'), each.attributes('data-collapsed')]);
    const tabIn = (reader: Reader, name: string) =>
      reader.findAll('[role=tab]').find((each) => each.text() === name)!;
    /** The tabs of each bar beside the page. */
    const bars = (reader: Reader) =>
      reader
        .findAll('[role=tablist]')
        .map((bar) => bar.findAll('[role=tab]').map((tab) => tab.text()));
    /** Opens the menu of a tab, and gives its items by name. */
    async function menuOf(reader: Reader, name: string) {
      await tabIn(reader, name).trigger('contextmenu');
      await flushPromises();
      return [...document.querySelectorAll<HTMLElement>('[role=menuitem]')];
    }
    async function chooses(reader: Reader, tab: string, item: string) {
      const items = await menuOf(reader, tab);
      items.find((each) => each.textContent.trim() === item)!.click();
      await flushPromises();
    }
    it('puts one beyond the page and one along the bottom, folded where it says so', async () => {
      const reader = await readerOf({ panels: [DOWNLOAD, TOOLS] }, false);
      expect(groups(reader)).toEqual([
        ['Pages', 'false'],
        ['Compiling', 'false'],
        ['Download', 'false'],
        ['Tools', 'true'],
      ]);
      expect(reader.find('[data-group=download]').text()).toContain('what download holds');
      expect(reader.find('[data-group=tools]').attributes('data-side')).toBe('bottom');
      await reader.find('button[title="Brings back Tools"]').trigger('click');
      expect(reader.find('[data-group=tools]').attributes('data-collapsed')).toBe('false');
      const sashes = reader
        .findAll('[role=separator]')
        .map((each) => each.attributes('aria-label'));
      expect(sashes.join(' ')).toContain('Tools');
    });

    it('lays out only what the page brings', async () => {
      const reader = await readerOf({ panels: [DOWNLOAD] }, false);
      expect(groups(reader).map(([name]) => name)).toEqual(['Pages', 'Compiling', 'Download']);
    });

    it('keeps the layout of that page apart from the others’', async () => {
      const reader = await readerOf({ contentsPanel: CONTENTS });
      const before = pagesWidth(reader);
      await reader.setProps({ contentsPanel: undefined, panels: [DOWNLOAD, TOOLS] });
      await movesLoaded();
      expect(pagesWidth(reader)).toBe(before);
      await reader.find('[data-group=download] button[title^="Collapses"]').trigger('click');
      await reader.setProps({ contentsPanel: CONTENTS, panels: undefined });
      expect(groups(reader)).toEqual([
        ['Pages', 'false'],
        ['Compiling', 'false'],
        ['On this page', 'false'],
      ]);
      await reader.setProps({ contentsPanel: undefined, panels: [DOWNLOAD, TOOLS] });
      expect(groups(reader)[2]).toEqual(['Download', 'true']);
    });

    it('moves a panel by its tab, and says where it lands', async () => {
      const reader = await readerOf({ panels: [DOWNLOAD, TOOLS] }, false);
      const tab = tabIn(reader, 'Download').element;
      await drags(tab, [600, 400], false);
      // The middle of the page would join its own tabs.
      expect(dropSays()).toContain('Stays where it was');
      tab.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, ...at(1250, 400) }));
      await flushPromises();
      expect(dropSays()).toContain('Sits on the right of Compiling');
      tab.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, ...at(600, 400) }));
      await flushPromises();
      expect(document.querySelector('[data-testid=panel-drop]')).toBeNull();
      await drags(tab, [100, 450]);
      expect(bars(reader)[0]).toEqual(['Pages', 'Download']);
      expect(reader.find('[role=complementary]').text()).toContain('what download holds');
      await tabIn(reader, 'Pages').trigger('mousedown', { button: 0 });
      expect(reader.find('[role=navigation]').text()).toContain('the list of pages');
    });

    it('never joins the page’s own tabs, and moves a whole group by its bar', async () => {
      const reader = await readerOf({ panels: [DOWNLOAD, TOOLS] }, false);
      const before = groups(reader);
      await drags(tabIn(reader, 'Download').element, [700, metrics.row * BASE_REM * 1.5]);
      expect(groups(reader)).toEqual(before);
      const bar = reader.find('[data-group=download] [role=tablist]').element;
      await drags(bar, [2, 450]);
      expect(groups(reader)[0]).toEqual(['Download', 'false']);
    });

    it('moves a tab from its menu with no drag, and gives it the focus', async () => {
      const reader = await readerOf({ panels: [DOWNLOAD, TOOLS] }, false);
      const alone = await menuOf(reader, 'Download');
      expect(
        alone.map((each) => [each.textContent.trim(), each.getAttribute('aria-disabled')]),
      ).toEqual([
        ['Split Up', 'true'],
        ['Split Down', 'true'],
        ['Split Left', 'true'],
        ['Split Right', 'true'],
        ['Move into Next Group', null],
        ['Move into Previous Group', null],
      ]);
      await chooses(reader, 'Download', 'Move into Previous Group');
      expect(bars(reader)[0]).toEqual(['Pages', 'Download']);
      expect(document.activeElement).toBe(tabIn(reader, 'Download').element);
      await chooses(reader, 'Download', 'Split Right');
      expect(groups(reader).map(([name]) => name)).toEqual([
        'Pages',
        'Download',
        'Compiling',
        'Tools',
      ]);
      await chooses(reader, 'Download', 'Move into Next Group');
      expect(bars(reader).at(-1)).toEqual(['Tools', 'Download']);
    });

    it('moves the tab that shows from a button of its bar, which the keyboard reaches', async () => {
      const reader = await readerOf({ panels: [DOWNLOAD, TOOLS] }, false);
      const button = reader.find('[data-group=download] button[aria-label="Move Tab"]');
      await button.trigger('keydown', { key: 'Enter' });
      await flushPromises();
      const items = [...document.querySelectorAll<HTMLElement>('[role=menuitem]')];
      expect(items).toHaveLength(6);
      items.find((each) => each.textContent.trim() === 'Move into Previous Group')!.click();
      await flushPromises();
      expect(bars(reader)[0]).toEqual(['Pages', 'Download']);
      expect(document.activeElement).toBe(tabIn(reader, 'Download').element);
    });

    it('has that button only where its panels move, and closes its menu with no move', async () => {
      const reader = await readerOf({ panels: [DOWNLOAD] }, false);
      const buttons = () => reader.findAll('button[aria-label="Move Tab"]');
      expect(buttons()).toHaveLength(2);
      const before = groups(reader);
      await buttons()[1]!.trigger('keydown', { key: 'Enter' });
      await flushPromises();
      document
        .querySelector('[role=menu]')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await flushPromises();
      expect(groups(reader)).toEqual(before);
      await reader.setProps({ panels: undefined });
      expect(buttons()).toHaveLength(0);
    });

    it('starts a panel along the bottom as tall as its content', async () => {
      const measured = new Set<() => void>();
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(private readonly measure: () => void) {
            measured.add(measure);
          }
          observe = vi.fn<() => void>();
          unobserve = vi.fn<() => void>();
          disconnect() {
            measured.delete(this.measure);
          }
        },
      );
      const high = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(0);
      try {
        const reader = await readerOf({ panels: [DOWNLOAD, { ...TOOLS, folded: false }] }, false);
        const height = () =>
          Number.parseFloat(
            reader.find('[data-group=tools]').attributes('style')!.split('height: ')[1]!,
          );
        const measure = async () => {
          for (const each of measured) {
            each();
          }
          await flushPromises();
        };
        await measure();
        expect(height()).toBe(metrics.least * BASE_REM);
        high.mockReturnValue(80);
        await measure();
        // Its tab row, the content, and half a rem above and under that.
        expect(height()).toBe(metrics.row * BASE_REM + 80 + BASE_REM);
      } finally {
        high.mockRestore();
        vi.unstubAllGlobals();
        stubWindow();
      }
    });

    it('has no group to move into where every panel shares one', async () => {
      const reader = await readerOf({ panels: [DOWNLOAD] }, false);
      await chooses(reader, 'Download', 'Move into Next Group');
      const items = await menuOf(reader, 'Download');
      const along = items.find((each) => each.textContent.trim() === 'Move into Next Group')!;
      expect(along.getAttribute('aria-disabled')).toBe('true');
      await reader.find('button[title^="Collapses"]').trigger('click');
      const strip = reader.findAll('[data-strip-tab]').map((each) => each.attributes('title'));
      expect(strip).toEqual(['Brings back Pages', 'Brings back Download']);
      await reader.find('[data-strip-tab=pages]').trigger('click');
      expect(reader.find('[role=navigation]').text()).toContain('the list of pages');
    });

    it('leaves the browser’s menu on the empty bar, and on a page whose panels stay', async () => {
      const reader = await readerOf({ panels: [DOWNLOAD] }, false);
      await reader.find('[data-group=download] [role=tablist]').trigger('contextmenu');
      await flushPromises();
      expect(document.querySelector('[role=menu]')).toBeNull();
      await reader.setProps({ panels: undefined });
      await drags(tabIn(reader, 'Pages').element, [1500, 450], false);
      expect(document.querySelector('[data-testid=panel-drop]')).toBeNull();
      const bar = reader.find('[data-group=pages] [role=tablist]').element;
      await drags(bar, [1500, 450], false);
      expect(document.querySelector('[data-testid=panel-drop]')).toBeNull();
      expect(await menuOf(reader, 'Pages')).toEqual([]);
    });
  });
});
