/** The page draws the one tooltip over the dialog or menu its control is in, and beside a menu. */
import { flushPromises } from '@vue/test-utils';
import { UModal } from '#components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, shallowRef } from 'vue';
import MagiciansTooltip from './MagiciansTooltip.vue';
import { tooltipGap } from './place.ts';
import { TOOLTIP_DELAY_MS } from './useTooltip.ts';
import { mountInApp } from '../../test/in-app.ts';
import { paintsOver } from '../../test/painted.ts';
import { BASE_REM } from '../windowing/sizes.ts';

const TOOLTIP_GAP = tooltipGap(BASE_REM);

const tooltip = () => document.body.querySelector<HTMLElement>('[data-testid=tooltip]');

/** The pointer at rest on a control until its tooltip shows. */
async function restOn(control: Element) {
  control.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
  await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS);
  await flushPromises();
}

/** Puts an element at `x`, `y`, `w` wide and `h` high, as the page would lay it out. */
function at(element: Element, x: number, y: number, width: number, height: number) {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(x, y, width, height));
}

/** The tooltip, mounted first, as the Trunk's window mounts it, and then `page`. */
const withTooltip = (page: () => unknown) =>
  mountInApp(defineComponent({ setup: () => () => [h(MagiciansTooltip), page()] }));

const pages: { unmount(): void }[] = [];
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  for (const page of pages.splice(0)) {
    page.unmount();
  }
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

/** A dialog's one button. */
const body = () => h('button', { title: 'Keeps the service' }, 'Keep');

/** A menu's one item. */
const item = () => h('button', { role: 'menuitem', title: 'Opens the logs' }, 'Logs');

/** A menu with one item, put on the page after the tooltip, at `x` and `width` wide. */
async function menu(x: number, width: number) {
  pages.push(await withTooltip(() => h('div', { role: 'menu' }, [item()])));
  const list = document.querySelector('[role=menu]')!;
  at(list, x, 100, width, 300);
  at(list.querySelector('[role=menuitem]')!, x + 4, 200, width - 8, 24);
  return list.querySelector('[role=menuitem]')!;
}

/** Where the tooltip's box went. */
const box = () => tooltip()!.parentElement!.style;

describe("the Trunk's tooltip over a surface", () => {
  it('is drawn over a dialog opened after it, and the backdrop behind the dialog', async () => {
    pages.push(await withTooltip(() => h(UModal, { open: true, title: 'Remove?' }, { body })));
    await flushPromises();
    const keep = document.querySelector<HTMLElement>('[role=dialog] button[title]')!;
    await restOn(keep);
    expect(tooltip()!.textContent).toBe('Keeps the service');
    expect(paintsOver(tooltip()!, keep)).toBe(true);
    expect(paintsOver(tooltip()!, document.querySelector('[data-slot=overlay]')!)).toBe(true);
  });
});

describe("a menu item's tooltip in the Trunk", () => {
  it('goes to the right of the menu, covering no item, where there is room', async () => {
    await restOn(await menu(100, 200));
    expect(box().left).toBe(`${300 + TOOLTIP_GAP}px`);
  });

  it('stays while the pointer crosses the menu to it, and goes on leaving the menu', async () => {
    const logs = await menu(100, 200);
    await restOn(logs);
    const list = logs.closest('[role=menu]')!;
    logs.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, relatedTarget: list }));
    await flushPromises();
    expect(tooltip()).not.toBeNull();
    list.dispatchEvent(
      new PointerEvent('pointerout', { bubbles: true, relatedTarget: document.body }),
    );
    await flushPromises();
    expect(tooltip()).toBeNull();
  });

  it('goes where the menu gets its place, which is after the keyboard reaches its first item', async () => {
    await menu(0, 200);
    const first = document.querySelector<HTMLElement>('[role=menuitem]')!;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    first.focus();
    await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS);
    expect(box().left).toBe(`${200 + TOOLTIP_GAP}px`);
    vi.spyOn(first.closest('[role=menu]')!, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(400, 100, 200, 300),
    );
    await vi.advanceTimersByTimeAsync(20);
    expect(box().left).toBe(`${600 + TOOLTIP_GAP}px`);
  });

  it('goes to the left of a menu at the right edge of the window', async () => {
    await restOn(await menu(globalThis.innerWidth - 200, 200));
    expect(Number.parseFloat(box().left)).toBeLessThan(globalThis.innerWidth - 200);
  });
});

/** A page with a control, and a menu open over it, or one going away. */
async function underMenu(state?: string) {
  const page = () => [
    h('button', { title: 'Opens the row', 'data-testid': 'row' }, 'Row'),
    h('div', { role: 'menu', 'data-state': state }, [item()]),
  ];
  pages.push(await withTooltip(page));
  return document.querySelector<HTMLElement>('[data-testid=row]')!;
}

describe('an open menu in the Trunk', () => {
  it("shows no tooltip of a control outside it, which would meet the menu, but its own items'", async () => {
    const row = await underMenu();
    await restOn(row);
    expect(tooltip()).toBeNull();
    await restOn(document.querySelector('[role=menuitem]')!);
    expect(tooltip()!.textContent).toBe('Opens the logs');
  });

  it.each([
    ['menu', undefined],
    ['menu', 'open'],
    ['listbox', 'open'],
  ])('takes away the tooltip showing as a %s opens with no press', async (role, state) => {
    const shown = shallowRef(false);
    const list = () => (shown.value ? [h('div', { role, 'data-state': state })] : []);
    pages.push(
      await withTooltip(() => [h('button', { title: 'Opens the row' }, 'Row'), ...list()]),
    );
    await restOn(document.querySelector('button[title]')!);
    expect(tooltip()).not.toBeNull();
    shown.value = true;
    await flushPromises();
    expect(tooltip()).toBeNull();
  });

  it('shows the tooltip beside a list that is always on the page', async () => {
    pages.push(
      await withTooltip(() => [
        h('button', { title: 'Opens the row' }, 'Row'),
        h('ul', { role: 'listbox' }),
      ]),
    );
    await restOn(document.querySelector('button[title]')!);
    expect(tooltip()!.textContent).toBe('Opens the row');
  });

  it('shows the tooltip outside a menu going away', async () => {
    await restOn(await underMenu('closed'));
    expect(tooltip()!.textContent).toBe('Opens the row');
  });

  it('takes away the tooltip showing as a right-click menu opens, by the pointer or the keys', async () => {
    pages.push(await withTooltip(() => h('button', { title: 'Opens the row' }, 'Row')));
    const row = document.querySelector<HTMLElement>('button[title]')!;
    await restOn(row);
    expect(tooltip()).not.toBeNull();
    row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
    await flushPromises();
    expect(tooltip()).toBeNull();
  });
});
