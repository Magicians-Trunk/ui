import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { h } from 'vue';
import MagiciansPoppedBack from './MagiciansPoppedBack.vue';
import MagiciansPoppedBar from './MagiciansPoppedBar.vue';
import MagiciansPanelTabs from './MagiciansPanelTabs.vue';
import MagiciansPoppedPlaces from './MagiciansPoppedPlaces.vue';
import { cutOff } from '../../test/cut-off.ts';
import { otherWindow } from '../../test/other-window.ts';

/** The rule of an icon, as the icon module writes it. */
const ruleOf = (icon: string) => `.i-${icon}{--svg:url("data:image/svg+xml,${icon}")}`;
/** Puts a style in the head of the page, until the test ends. */
function styled(css: string) {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  onTestFinished(() => style.remove());
}

describe('the way back from a window of its own', () => {
  it('names where the panel goes back to, and asks for it to go back', async () => {
    const back = await mountSuspended(MagiciansPoppedBack, {
      props: { back: 'Puts this back in the side panel' },
    });
    expect(back.find('button').attributes()).toMatchObject({
      'aria-label': 'Move into Main Window',
      title: 'Puts this back in the side panel',
    });
    await back.find('button').trigger('click');
    expect(back.emitted('back')).toHaveLength(1);
  });

  it('stands alone at the end of a bar that drags the window', async () => {
    const bar = await mountSuspended(MagiciansPoppedBar, {
      props: { back: 'Puts this back in the binder' },
    });
    expect(bar.find('[data-testid=popped-bar]').classes()).toContain('window-bar');
    await bar.find('button').trigger('click');
    expect(bar.emitted('back')).toHaveLength(1);
  });
});

describe('MagiciansPoppedPlaces', () => {
  it('draws each panel into its own place, with its way back', async () => {
    const tree = document.createElement('div');
    const note = document.createElement('div');
    document.body.append(tree, note);
    const places = await mountSuspended(MagiciansPoppedPlaces, {
      props: {
        places: [
          { pane: 'tree', place: tree, back: 'the binder' },
          { pane: 'note', place: note, back: 'the bottom panel' },
        ],
      },
      slots: {
        default: ({ pane, back }: { pane: string; back: string }) => h('p', `${pane} → ${back}`),
      },
    });
    expect(tree.textContent).toBe('tree → the binder');
    expect(note.textContent).toBe('note → the bottom panel');
    places.unmount();
    expect(tree.textContent).toBe('');
    tree.remove();
    note.remove();
  });

  it('shows its icons in its window, with the rule of each, and leaves no rule once it goes', async () => {
    const { page } = otherWindow();
    const rules = () => [...page.head.querySelectorAll('style')].map((each) => each.textContent);
    styled(ruleOf('bold'));
    styled('p{color:red}');
    const places = await mountSuspended(MagiciansPoppedPlaces, {
      props: { places: [{ pane: 'tree', place: page.body, back: 'the binder' }] },
    });
    expect(rules()).toContain(ruleOf('bold'));
    expect(rules()).not.toContain('p{color:red}');
    styled(ruleOf('italic'));
    await Promise.resolve();
    expect(rules()).toContain(ruleOf('italic'));
    places.unmount();
    expect(rules()).toEqual([]);
  });

  it("goes by the tabs' room in the window that shows them, also once they move on", async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    onTestFinished(() => void vi.useRealTimers());
    const [one, next] = [otherWindow(), otherWindow()];
    const inWindow = ({ page }: typeof one) => [
      { pane: 'tree', place: page.body, back: 'the binder' },
    ];
    const tabs = [{ id: 'tree', title: 'Binder', symbol: 'i-lucide-list' }];
    const places = await mountSuspended(MagiciansPoppedPlaces, {
      props: { places: inWindow(one) },
      slots: { default: () => h(MagiciansPanelTabs, { label: 'Tabs', active: 'tree', tabs }) },
    });
    const list = one.page.querySelector('[role=tablist]')!;
    // One watch goes by the names' room, and one by the tabs' own.
    expect(one.watched()).toEqual([list, list]);
    await places.setProps({ places: inWindow(next) });
    expect(one.watched()).toEqual([]);
    expect(next.watched()).toEqual([list, list]);
    Object.defineProperty(list, 'clientWidth', { value: 40 });
    cutOff(list.querySelector<HTMLElement>('[data-slot=tab-name]')!);
    await next.sizes();
    expect(list.querySelector('[data-slot=tab-name]')).toBeNull();
    places.unmount();
    expect(next.watched()).toEqual([]);
  });
});
