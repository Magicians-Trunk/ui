import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vite-plus/test';
import MagiciansPanelTabs from '../../app/components/MagiciansPanelTabs.vue';
import type { PanelTab } from '../../app/types/panel-tabs.ts';

const tabs: PanelTab[] = ['A', 'B', 'C'].map((title) => ({
  id: title.toLowerCase(),
  title,
  closable: true,
}));
const mountTabs = (props: Record<string, unknown> = {}) =>
  mountSuspended(MagiciansPanelTabs, {
    props: { tabs, active: 'a', label: 'Open documents', movable: true, ...props },
    attachTo: document.body,
  });
type Mounted = Awaited<ReturnType<typeof mountTabs>>;
const tabOf = (wrapper: Mounted, name: string) =>
  wrapper.findAll<HTMLElement>('[role=tab]').find((tab) => tab.text() === name)!;
const holderOf = (wrapper: Mounted, name: string) => wrapper.find(`[data-panel-tab="${name}"]`);
function key(wrapper: Mounted, name: string, pressed: string, shiftKey = false) {
  const event = new KeyboardEvent('keydown', {
    key: pressed,
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  tabOf(wrapper, name).element.dispatchEvent(event);
  return event;
}
describe('MagiciansPanelTabs with tabs that move', () => {
  it('gives the frame a press on a tab, and one on the empty part of the bar, and drags nothing itself', async () => {
    const wrapper = await mountTabs({ carried: 'c' });
    expect(holderOf(wrapper, 'c').attributes('draggable')).toBeUndefined();
    expect(holderOf(wrapper, 'c').classes()).toContain('opacity-40');
    await tabOf(wrapper, 'B').trigger('pointerdown');
    expect(wrapper.emitted('press')?.[0]?.[1]).toBe('b');
    expect(wrapper.emitted('pressBar')).toBeUndefined();
    await wrapper.find('[role=tablist]').trigger('pointerdown');
    expect(wrapper.emitted('pressBar')).toHaveLength(1);
    wrapper.unmount();
  });

  it('moves a tab a step with Shift and an arrow, keeping the focus on it', async () => {
    const wrapper = await mountTabs();
    tabOf(wrapper, 'B').element.focus();
    expect(key(wrapper, 'B', 'ArrowRight', true).defaultPrevented).toBe(true);
    expect(key(wrapper, 'B', 'ArrowLeft', true).defaultPrevented).toBe(true);
    // Nothing is past the ends.
    key(wrapper, 'A', 'ArrowLeft', true);
    key(wrapper, 'C', 'ArrowRight', true);
    await nextTick();
    expect(wrapper.emitted('move')).toEqual([
      ['b', 'c', 'after'],
      ['b', 'a', 'before'],
    ]);
    expect(document.activeElement).toBe(tabOf(wrapper, 'B').element);
    expect(wrapper.emitted('activate')).toBeUndefined();
    // Tabs that don't move step with Shift as without.
    const fixed = await mountTabs({ movable: false });
    key(fixed, 'A', 'ArrowRight', true);
    expect(fixed.emitted('activate')).toEqual([['b']]);
    expect(fixed.emitted('move')).toBeUndefined();
    for (const each of [wrapper, fixed]) {
      each.unmount();
    }
  });

  it('closes a tab by Delete or a middle click, saying so, unless it waits or is kept', async () => {
    const why = 'The project is being read again.';
    const wrapper = await mountTabs({
      tabs: [tabs[0], { ...tabs[1], refused: why }, { ...tabs[2], closeRefused: why }],
    });
    expect(tabOf(wrapper, 'A').attributes()).toMatchObject({
      'aria-description': 'Delete closes it.',
      'aria-keyshortcuts': 'Delete Backspace',
    });
    for (const name of ['B', 'C']) {
      expect(tabOf(wrapper, name).attributes('aria-keyshortcuts')).toBeUndefined();
    }
    expect(tabOf(wrapper, 'B').attributes('aria-description')).toBe(why);
    expect(tabOf(wrapper, 'C').attributes('aria-description')).toBeUndefined();
    expect(key(wrapper, 'A', 'Delete').defaultPrevented).toBe(true);
    key(wrapper, 'A', 'Backspace');
    key(wrapper, 'B', 'Delete');
    key(wrapper, 'C', 'Delete');
    await holderOf(wrapper, 'a').trigger('auxclick', { button: 1 });
    await holderOf(wrapper, 'a').trigger('auxclick', { button: 2 });
    await holderOf(wrapper, 'b').trigger('auxclick', { button: 1 });
    expect(wrapper.emitted('close')).toEqual([['a'], ['a'], ['a']]);
    // A tab that does not close lets Delete go by.
    const open = await mountTabs({ tabs: [{ id: 'a', title: 'A' }] });
    expect(key(open, 'A', 'Delete').defaultPrevented).toBe(false);
    expect(tabOf(open, 'A').attributes('aria-description')).toBeUndefined();
    for (const each of [wrapper, open]) {
      each.unmount();
    }
  });
});
