import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it, vi } from 'vitest';
import MagiciansPanelControls from './MagiciansPanelControls.vue';
import MagiciansPanelDrop from './MagiciansPanelDrop.vue';
import MagiciansPanelCollapse from './MagiciansPanelCollapse.vue';
import { ICON_DISABLED_LOOK } from '../theme/disabled-look.ts';
import { metrics, pixels } from './sizes.ts';

/** How far from the pointer the words of a drop sit, as a style adds it. */
const GAP = `${metrics.dropWords}rem`;
const MARKER = pixels().markerWidth;

describe('MagiciansPanelDrop', () => {
  it('draws where a carried panel lands, the mark among the tabs, and says what letting go does', async () => {
    const drop = await mountSuspended(MagiciansPanelDrop, {
      props: {
        picture: {
          rect: { x: 10, y: 20, w: 300, h: 400 },
          marker: { x: 50, y: 24, w: MARKER, h: 26 },
          says: 'Joins Side panel as a tab',
          pointer: { x: 100, y: 200 },
          title: 'History',
        },
      },
    });
    const [place, mark] = drop.findAll('[data-testid=panel-drop] > div');
    expect(place!.attributes('style')).toContain('width: 300px');
    expect(mark!.attributes('style')).toContain(`width: ${MARKER}px`);
    const says = drop.find('[role=status]');
    expect(says.text()).toBe('History: Joins Side panel as a tab');
    expect(says.attributes('style')).toContain(`left: calc(100px + ${GAP})`);
    expect(drop.find('[data-testid=panel-drop]').classes()).toContain('pointer-events-none');
    await drop.setProps({
      picture: {
        rect: undefined,
        marker: undefined,
        says: 'Stays where it was',
        pointer: { x: 0, y: 0 },
        title: 'History',
      },
    });
    expect(drop.findAll('[data-testid=panel-drop] > div')).toHaveLength(0);
  });

  it('keeps its words inside the window at the right and the bottom edge', async () => {
    const pointer = { x: globalThis.innerWidth - 10, y: globalThis.innerHeight - 10 };
    const picture = { rect: undefined, marker: undefined, says: 'Joins it', pointer, title: 'A' };
    const drop = await mountSuspended(MagiciansPanelDrop, { props: { picture } });
    const style = drop.find('[role=status]').attributes('style');
    expect(style).toContain(`right: calc(100% - ${pointer.x}px + ${GAP})`);
    expect(style).toContain(`bottom: calc(100% - ${pointer.y}px + ${GAP})`);
    expect(style).not.toMatch(/left|top/u);
  });

  it('says what letting go does in the window under the pointer, by where it is on the screen', async () => {
    vi.stubGlobal('screenX', 1000);
    vi.stubGlobal('screenY', 100);
    const picture = {
      rect: { x: 10, y: 20, w: 300, h: 400 },
      marker: undefined,
      says: 'Moves into the window of History',
      pointer: { x: -500, y: 300 },
      title: 'Compile',
      away: { window: 'history', screenX: 1200, screenY: 400 },
    };
    // The app's window draws where it would land in it, and leaves the words to the other.
    const main = await mountSuspended(MagiciansPanelDrop, { props: { picture } });
    expect(main.findAll('[data-testid=panel-drop] > div')).toHaveLength(1);
    expect(main.find('[role=status]').exists()).toBe(false);
    const away = await mountSuspended(MagiciansPanelDrop, {
      props: { picture, window: 'history' },
    });
    expect(away.findAll('[data-testid=panel-drop] > div')).toHaveLength(0);
    const says = away.find('[role=status]');
    expect(says.text()).toBe('Compile: Moves into the window of History');
    const bar = globalThis.outerHeight - globalThis.innerHeight;
    expect(says.attributes('style')).toContain(
      `left: calc(200px + ${GAP}); top: calc(${300 - bar}px + ${GAP})`,
    );
    const other = await mountSuspended(MagiciansPanelDrop, {
      props: { picture, window: 'styles' },
    });
    expect(other.find('[role=status]').exists()).toBe(false);
    vi.unstubAllGlobals();
  });
});

describe('MagiciansPanelControls', () => {
  it('moves the tab the group shows into a window of its own, where the app can', async () => {
    const controls = await mountSuspended(MagiciansPanelControls, {
      props: { canPopOut: true },
    });
    const popOut = controls.find('button');
    expect(popOut.attributes()).toMatchObject({
      'aria-label': 'Move into New Window',
      title: 'Moves into a new window',
    });
    await controls.setProps({ keys: '⌃⌘N' });
    expect(popOut.attributes('title')).toBe('Moves into a new window (⌃⌘N)');
    await popOut.trigger('click');
    expect(controls.emitted('popOut')).toHaveLength(1);
    // A tab that can't have one keeps the button, disabled, with why.
    await controls.setProps({ reason: 'Settings stays in the project window.' });
    expect(popOut.attributes()).toMatchObject({
      'aria-disabled': 'true',
      title: 'Settings stays in the project window.',
    });
    await popOut.trigger('click');
    expect(controls.emitted('popOut')).toHaveLength(1);
    await controls.setProps({ canPopOut: false, reason: undefined });
    expect(controls.findAll('button')).toHaveLength(0);
  });
});

describe('MagiciansPanelCollapse', () => {
  it('collapses its group, and stays disabled with its reason as the last thing open', async () => {
    const button = await mountSuspended(MagiciansPanelCollapse, { props: { canCollapse: true } });
    expect(button.attributes()).toMatchObject({
      'aria-label': 'Collapse to a strip',
      title: 'Collapses this to a strip',
    });
    await button.trigger('click');
    expect(button.emitted('collapse')).toHaveLength(1);
    await button.setProps({ canCollapse: false });
    expect(button.attributes()).toMatchObject({
      'aria-disabled': 'true',
      title: 'Nothing else in the window is open to take its place',
    });
    // Greyed out at full strength, apart from an enabled icon.
    expect(button.classes()).toEqual(expect.arrayContaining(ICON_DISABLED_LOOK.split(' ')));
    await button.trigger('click');
    expect(button.emitted('collapse')).toHaveLength(1);
  });
});
