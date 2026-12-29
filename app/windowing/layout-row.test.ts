/** The row of an app's layouts in the title bar. */
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import MagiciansTitleBar from '../shell/MagiciansTitleBar.vue';
import MagiciansLayoutRow from './MagiciansLayoutRow.vue';

/** What the row's size watcher is told, as the row changes size. */
let resized = () => {};
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(told: () => void) {
        resized = told;
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

const REASON = 'Your own steps run';
const layouts = [
  { id: 'Write', label: 'Write', icon: 'i-lucide-pen-line', says: 'The layout in use' },
  { id: 'Read', label: 'Read', icon: 'i-lucide-book-open', says: 'Shows the Read layout' },
];
const mountRow = (props: Record<string, unknown> = {}) =>
  mountSuspended(MagiciansLayoutRow, {
    props: { layouts, used: 'Write', label: 'Layouts', ...props },
    attachTo: document.body,
  });
type Row = Awaited<ReturnType<typeof mountRow>>;
const toggles = (row: Row) => row.findAll<HTMLElement>('button');
const names = (row: Row) => row.findAll('[data-slot=tab-name]').map((name) => name.text());

/** Sets sizes a layout would give an element. */
function laid(element: Element, sizes: Record<string, number>) {
  for (const [name, value] of Object.entries(sizes)) {
    Object.defineProperty(element, name, { value, configurable: true });
  }
}

describe('MagiciansLayoutRow', () => {
  it('shows each layout with its icon and name, and the one in use as pressed', async () => {
    const row = await mountRow();
    expect(row.attributes()).toMatchObject({ role: 'group', 'aria-label': 'Layouts' });
    expect(names(row)).toEqual(['Write', 'Read']);
    expect(toggles(row).map((toggle) => toggle.attributes('aria-pressed'))).toEqual([
      'true',
      'false',
    ]);
    expect(toggles(row)[1]!.attributes('title')).toBe('Shows the Read layout');
    row.unmount();
  });

  it('asks for the layout pressed, and for nothing at a press of the one in use', async () => {
    const row = await mountRow();
    await toggles(row)[0]!.trigger('click');
    expect(row.emitted('choose')).toBeUndefined();
    await toggles(row)[1]!.trigger('click');
    expect(row.emitted('choose')).toEqual([['Read']]);
    row.unmount();
  });

  it('keeps a layout with a reason in the Tab order, says why, and asks for nothing', async () => {
    const row = await mountRow({ layouts: layouts.map((each) => ({ ...each, reason: REASON })) });
    const read = toggles(row)[1]!;
    expect(read.attributes()).toMatchObject({ 'aria-disabled': 'true', title: REASON });
    await read.trigger('click');
    expect(row.emitted('choose')).toBeUndefined();
    row.unmount();
  });

  it('shows the icons alone, with their names for a screen reader, where the names do not fit', async () => {
    const row = await mountRow();
    for (const name of row.findAll('[data-slot=tab-name]')) {
      laid(name.element, { scrollWidth: 80, clientWidth: 40 });
      laid(name.element.closest('[data-panel-tab]')!, { offsetWidth: 60 });
    }
    laid(row.element, { clientWidth: 120 });
    resized();
    await nextTick();
    expect(names(row)).toEqual([]);
    expect(toggles(row).map((toggle) => toggle.attributes('aria-label'))).toEqual([
      'Write',
      'Read',
    ]);
    laid(row.element, { clientWidth: 200 });
    resized();
    await nextTick();
    expect(names(row)).toEqual(['Write', 'Read']);
    row.unmount();
  });

  it('stands at the start of the title bar', async () => {
    const bar = await mountSuspended(MagiciansTitleBar, {
      props: { name: 'Guide' },
      slots: { start: () => 'Layouts here' },
    });
    expect(bar.element.firstElementChild!.textContent).toBe('Layouts here');
  });
});
