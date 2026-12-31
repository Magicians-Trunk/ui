/** Moves of several tabs together, which keep their order. Each is a pure function. */
import { activate, find, locate, movePanel } from './layout.ts';
import type { DropTarget, Layout } from './layout.ts';
import { dockOwn, poppedOf } from './layout-popped.ts';
import { joinWindow, showInWindow, windowHolding } from './layout-popped-windows.ts';

/** Where a command moves tabs along their own bar. */
export type AlongBar = 'left' | 'right' | 'start' | 'end';

/** The place that tabs of a bar move to, which counts them where they stand, as a drop's does. */
export function placeAlong(
  bar: readonly string[],
  panels: readonly string[],
  to: AlongBar,
): number {
  // The place after the tab past the last one that moves.
  const pastNext = 2;
  return {
    left: () => Math.max(0, bar.indexOf(panels[0]!) - 1),
    right: () => Math.min(bar.length, bar.indexOf(panels.at(-1)!) + pastNext),
    start: () => 0,
    end: () => bar.length,
  }[to]();
}

/** Whether a drop splits a group with all of its tabs, which changes nothing. */
export function splitsItself(
  state: Layout,
  panels: readonly string[],
  target: DropTarget,
): boolean {
  const node = target.kind === 'split' ? find(state, target.groupId)?.node : undefined;
  return (
    node?.type === 'group' &&
    node.panels.length > 0 &&
    node.panels.every((panel) => panels.includes(panel))
  );
}

/** The target of the next of several tabs: right after the one before, where the place is given. */
function after(state: Layout, before: string, target: DropTarget): DropTarget {
  const at = locate(state, before)!;
  if (at.kind === 'drawer') {
    return target;
  }
  return target.kind === 'tab' && target.index === undefined
    ? target
    : {
        kind: 'tab',
        groupId: at.holder.id,
        index: at.holder.panels.indexOf(before) + 1,
        ...(target.kind === 'tab' && target.pinned !== undefined && { pinned: target.pinned }),
      };
}

/**
 * Moves tabs to `target` together, in the order given, and shows `lead` there. `move` moves one
 * where the app has its own way.
 */
export function movePanels(
  state: Layout,
  panels: readonly string[],
  target: DropTarget,
  lead: string,
  move: (state: Layout, panel: string, target: DropTarget) => Layout = movePanel,
): Layout {
  let next = state;
  for (const [at, panel] of panels.entries()) {
    next = move(next, panel, at === 0 ? target : after(next, panels[at - 1]!, target));
  }
  return panels.length > 1 ? activate(next, lead) : next;
}

/** Moves tabs along the bar of the window of their own that they are in, and shows `lead`. */
export function movePoppedAlong(
  state: Layout,
  panels: readonly string[],
  to: AlongBar,
  lead: string,
): Layout {
  const { name, tabs } = windowHolding(state, lead)!;
  const place = placeAlong(tabs, panels, to);
  let next = state;
  for (const [at, panel] of panels.entries()) {
    const { from } = poppedOf(next, panel)!;
    const others = windowHolding(next, panel)!.tabs.filter((tab) => tab !== panel);
    const index =
      at === 0
        ? tabs.slice(0, place).filter((tab) => tab !== panel).length
        : others.indexOf(panels[at - 1]!) + 1;
    next = joinWindow(dockOwn(next, panel), panel, name, { index, from });
  }
  return showInWindow(next, lead);
}
