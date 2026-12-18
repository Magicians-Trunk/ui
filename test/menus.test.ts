import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import MagiciansContextMenu from '../app/components/MagiciansContextMenu.vue';
import MagiciansDropdownMenu from '../app/components/MagiciansDropdownMenu.vue';
import { mountInApp } from './in-app.ts';

const REASON = 'Select two or more items in the binder to merge them.';
const ITEMS = [
  [
    { label: 'Open', description: 'In a tab of its own' },
    { label: 'Merge', disabled: true, description: REASON },
  ],
];

/**
 * Moves the faked clock on 100 ms, which runs the menu's own timers and the work they start. A
 * context menu follows its pointer every frame, so its timers never run out.
 */
async function runTimers() {
  await vi.advanceTimersByTimeAsync(100);
}
/** Fakes the timers once the component is mounted, as the mount runs on real ones. */
function fakeTimers() {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
}
afterEach(() => {
  vi.useRealTimers();
});

const item = (label: string) =>
  [...document.body.querySelectorAll<HTMLElement>('[role=menuitem]')].find((shown) =>
    shown.textContent?.includes(label),
  )!;

/** Says the off item draws its label alone, its reason its tooltip, and the other its note. */
function drawnWithoutReasons() {
  const merge = item('Merge');
  expect(merge.textContent).toBe('Merge');
  expect(merge.getAttribute('title')).toBe(REASON);
  expect(merge.getAttribute('aria-description')).toBe(REASON);
  expect(merge.querySelector('[data-slot=itemDescription]')).toBeNull();
  expect(item('Open').querySelector('[data-slot=itemDescription]')?.textContent).toBe(
    'In a tab of its own',
  );
}

describe('MagiciansDropdownMenu', () => {
  it('opens on the trigger it is given, and draws no reason under an off item', async () => {
    const page = await mountInApp(MagiciansDropdownMenu, {
      props: { items: ITEMS, defaultOpen: true },
      slots: { default: () => h('button', { 'data-testid': 'more' }, 'More') },
    });
    fakeTimers();
    await runTimers();
    expect(document.body.querySelector('[data-testid=more]')).not.toBeNull();
    drawnWithoutReasons();
    page.unmount();
  });
});

describe('MagiciansContextMenu', () => {
  it('opens where its area is right-clicked, and draws no reason under an off item', async () => {
    const page = await mountInApp(MagiciansContextMenu, {
      props: { items: ITEMS },
      slots: { default: () => h('div', { 'data-testid': 'area' }, 'Area') },
    });
    fakeTimers();
    const area = document.body.querySelector<HTMLElement>('[data-testid=area]')!;
    expect(area.textContent).toBe('Area');
    area.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 4, clientY: 4 }),
    );
    await runTimers();
    drawnWithoutReasons();
    page.unmount();
  });
});
