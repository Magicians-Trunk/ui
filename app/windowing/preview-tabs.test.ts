/** A preview tab: how the layout opens and keeps one, and how a tab bar shows it. */
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { enableAutoUnmount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { checkLayout } from './layout-check.ts';
import { pinTab } from './layout-pins.ts';
import { popOut } from './layout-popped.ts';
import { joinWindow } from './layout-popped-windows.ts';
import { isPreview, keepTab, openPreview, previewTab } from './layout-preview.ts';
import { createLayout, groupsOf, movePanel, removePanel } from './layout.ts';
import type { Layout } from './layout.ts';
import MagiciansPanelTabs from './MagiciansPanelTabs.vue';
import type { PanelTab } from './panel-tabs.ts';

enableAutoUnmount(afterEach);
afterEach(() => vi.unstubAllGlobals());

function groupIn(layout: Layout, at = 0) {
  const { panels, active, preview } = groupsOf(layout.root)[at]!;
  return { panels, active, preview };
}

describe('a preview in the layout', () => {
  it('opens beside the tab that shows, and the next one takes its place', () => {
    const first = openPreview(createLayout(['a', 'b']), 'g1', 'c');
    expect(groupIn(first)).toEqual({ panels: ['a', 'c', 'b'], active: 'c', preview: 'c' });
    const second = openPreview(first, 'g1', 'd');
    expect(groupIn(second)).toEqual({ panels: ['a', 'd', 'b'], active: 'd', preview: 'd' });
  });

  it('opens in a group with no tabs', () => {
    const opened = openPreview(createLayout(), 'g1', 'a');
    expect(groupIn(opened)).toEqual({ panels: ['a'], active: 'a', preview: 'a' });
  });

  it('shows a panel that is open already, and leaves the preview as it is', () => {
    const layout = openPreview(createLayout(['a', 'b']), 'g1', 'c');
    expect(groupIn(openPreview(layout, 'g1', 'b'))).toEqual({
      panels: ['a', 'c', 'b'],
      active: 'b',
      preview: 'c',
    });
    const split = movePanel(layout, 'b', { kind: 'split', groupId: 'g1', side: 'right' });
    const elsewhere = openPreview(split, 'g1', 'b');
    expect(groupIn(elsewhere)).toMatchObject({ panels: ['a', 'c'], preview: 'c' });
    expect(groupIn(elsewhere, 1)).toMatchObject({ panels: ['b'], active: 'b' });
  });

  it('is a normal tab once it is kept, so the next preview opens beside it', () => {
    const kept = keepTab(openPreview(createLayout(['a']), 'g1', 'b'), 'b');
    expect(groupIn(kept)).toEqual({ panels: ['a', 'b'], active: 'b', preview: undefined });
    expect(groupIn(openPreview(kept, 'g1', 'c')).panels).toEqual(['a', 'b', 'c']);
  });

  it('changes nothing for a tab that is no preview, or that no group holds', () => {
    const layout = openPreview(createLayout(['a']), 'g1', 'b');
    expect(keepTab(layout, 'a')).toBe(layout);
    expect(keepTab(layout, 'gone')).toBe(layout);
  });

  it('is a tab that is open, which keeps the preview before it', () => {
    const layout = previewTab(openPreview(createLayout(['a', 'b']), 'g1', 'c'), 'a');
    expect(groupIn(layout)).toEqual({ panels: ['a', 'c', 'b'], active: 'c', preview: 'a' });
    expect([isPreview(layout, 'a'), isPreview(layout, 'c')]).toEqual([true, false]);
  });

  it('is never a pinned tab, one in a drawer, or one that has gone', () => {
    const pinned = pinTab(createLayout(['a', 'b']), 'a');
    expect(previewTab(pinned, 'a')).toBe(pinned);
    const drawer = movePanel(pinned, 'b', { kind: 'drawer', edge: 'left' });
    expect(previewTab(drawer, 'b')).toBe(drawer);
    expect(isPreview(drawer, 'b')).toBe(false);
    expect(previewTab(pinned, 'gone')).toBe(pinned);
  });

  it('is one tab of a window of its own, until it is kept or moves', () => {
    const out = joinWindow(popOut(createLayout(['a', 'b', 'c']), 'a'), 'b', 'a');
    const first = previewTab(out, 'a');
    const second = previewTab(first, 'b');
    expect([isPreview(first, 'a'), isPreview(second, 'a')]).toEqual([true, false]);
    expect(isPreview(second, 'b')).toBe(true);
    expect(checkLayout(second)).toEqual(second);
    expect(isPreview(keepTab(second, 'b'), 'b')).toBe(false);
  });

  it('ends as the tab closes, and a move keeps the tab', () => {
    const layout = openPreview(createLayout(['a']), 'g1', 'b');
    expect(groupIn(removePanel(layout, 'b')).preview).toBeUndefined();
    expect(groupIn(removePanel(layout, 'a')).preview).toBe('b');
    const moved = movePanel(layout, 'b', { kind: 'split', groupId: 'g1', side: 'right' });
    expect([groupIn(moved).preview, groupIn(moved, 1).preview]).toEqual([undefined, undefined]);
  });

  it('comes back with a kept layout, only for a tab of its group', () => {
    const layout = openPreview(createLayout(['a']), 'g1', 'b');
    expect(checkLayout(layout)).toEqual(layout);
    expect(checkLayout({ ...layout, root: { ...layout.root, preview: 'z' } })).toBeUndefined();
  });

  it('opens in no part of the layout that is not a group', () => {
    expect(() => openPreview(createLayout(['a']), 'gone', 'b')).toThrow('No group gone');
  });
});

const tabs: PanelTab[] = [
  { id: 'kept', title: 'Chapter One' },
  { id: 'preview', title: 'Notes', preview: true, closable: true },
  { id: 'both', title: 'It was dark', preview: true, untitled: true },
];
const mountBar = (props: Record<string, unknown> = {}) =>
  mountSuspended(MagiciansPanelTabs, {
    props: { tabs, active: 'kept', label: 'Editor', ...props },
    attachTo: document.body,
  });
type Bar = Awaited<ReturnType<typeof mountBar>>;
const tabIn = (bar: Bar, id: string) => bar.get(`[data-panel-tab=${id}] [role=tab]`);

describe('a preview on a tab bar', () => {
  it('has its name in italics, and an eye that a stand-in for a title does not have', async () => {
    const bar = await mountBar({ tabs: [...tabs, { id: 'stand', title: 'So', untitled: true }] });
    const look = (id: string) => ({
      eye: tabIn(bar, id).find('[data-slot=preview-mark]').exists(),
      name: tabIn(bar, id).get('[data-slot=tab-name]').classes(),
    });
    expect(look('kept').eye).toBe(false);
    expect(look('kept').name).not.toContain('italic');
    expect(look('preview').eye).toBe(true);
    expect(look('preview').name).toContain('italic');
    expect(look('preview').name).not.toContain('text-muted');
    expect(look('both')).toEqual({
      eye: true,
      name: expect.arrayContaining(['italic', 'text-muted']),
    });
    expect(look('stand').eye).toBe(false);
  });

  it('tells a screen reader that it is a preview', async () => {
    const bar = await mountBar();
    const heard = (id: string) => tabIn(bar, id).attributes('aria-description');
    expect(heard('kept')).toBeUndefined();
    expect(heard('preview')).toBe('Preview. Delete closes it.');
    expect(heard('both')).toBe('No title. Preview.');
  });

  it('asks the app to keep it on a double click, and asks nothing for a normal tab', async () => {
    const bar = await mountBar();
    await tabIn(bar, 'kept').trigger('dblclick');
    expect(bar.emitted('keep')).toBeUndefined();
    await tabIn(bar, 'preview').trigger('dblclick');
    expect(bar.emitted('keep')).toEqual([['preview']]);
  });

  it('says so in its name and its tooltip where the bar shows its symbol alone', async () => {
    const watchers: (() => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(told: () => void) {
          watchers.push(told);
        }
        observe() {}
        disconnect() {}
      },
    );
    const symbol = 'i-lucide-notebook';
    const bar = await mountBar({
      tabs: [
        { id: 'plain', title: 'Notes', symbol, preview: true },
        { id: 'said', title: 'Page', symbol, preview: true, says: 'Shows the page' },
      ],
    });
    for (const name of bar.findAll('[data-slot=tab-name]')) {
      Object.defineProperty(name.element, 'scrollWidth', { value: 80 });
    }
    watchers.forEach((told) => told());
    await nextTick();
    expect(tabIn(bar, 'plain').attributes()).toMatchObject({
      'aria-label': 'Notes (preview)',
      title: 'Notes (preview)',
    });
    expect(tabIn(bar, 'said').attributes('title')).toBe('Page (preview). Shows the page');
    expect(tabIn(bar, 'said').attributes('aria-description')).toBeUndefined();
    expect(tabIn(bar, 'said').find('[data-slot=preview-mark]').exists()).toBe(false);
    expect(tabIn(bar, 'said').find('.iconify').classes().join(' ')).toContain('notebook');
  });
});
