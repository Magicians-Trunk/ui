/**
 * A window of free splits on the layout tree (`layout.ts`). Every group goes wherever the person
 * drags it, and splits nest with no limit. The app names one group to keep: the one that holds its
 * document. It folds last for want of room. A narrow window gives it the whole window, and every
 * other group leaves a strip on the window's edge nearest to it, to slide over as a drawer.
 */
import { find, groupsOf, must, removePanel } from './layout.ts';
import type { Group, Layout, LayoutNode, Rect, Side } from './layout.ts';
import type { GutterRects, Rects } from './layout-rects.ts';

/** The id of a group's element on the page, which its strip and its edges control. */
export const paneId = (place: string) => `pane-${place}`;

/** The group a panel is in, if it is in the window. */
export function groupOf(layout: Layout, panel: string): Group | undefined {
  return groupsOf(layout.root).find((group) => group.panels.includes(panel));
}

/**
 * The layout as a carried panel leaves it, to name its group by the tab that goes on there. A panel
 * alone in its group is still what names it.
 */
export function afterLeaving(layout: Layout, panel: string): Layout {
  const group = groupOf(layout, panel);
  return group && group.panels.length > 1 ? removePanel(layout, panel) : layout;
}

/**
 * Where a node is drawn: its own place, or, inside a folded split, the strip of the split round
 * it.
 */
export function drawnAt(layout: Layout, rects: Rects, id: string): Rect {
  let found = find(layout, id);
  while (found && rects.nodes[found.node.id] === undefined) {
    found = found.parent && find(layout, found.parent.id);
  }
  return must(found && rects.nodes[found.node.id], `node ${id}`);
}

/**
 * The edge of the window a group is nearest, as the kept group sees it: left or right of it, or
 * else above or below it. A group folds toward this edge, and a narrow window leaves its strip there.
 */
export function sideOf(layout: Layout, rects: Rects, id: string, keep: string): Side {
  const box = drawnAt(layout, rects, id);
  const kept = drawnAt(layout, rects, keep);
  const x = box.x + box.w / 2;
  if (x < kept.x) {
    return 'left';
  }
  if (x > kept.x + kept.w) {
    return 'right';
  }
  return box.y + box.h / 2 > kept.y + kept.h / 2 ? 'bottom' : 'top';
}

/** Where a narrow window draws its groups: the kept one, and the strip of each other one. */
export interface NarrowPlaces {
  keep: Rect;
  strips: Record<string, Rect>;
}

/**
 * Where a narrow window draws its groups, each with the edge it is on. The strips on the left and
 * right stand full height, side by side from the edge in. Those on the top and bottom lie between
 * them, one over another. Each is `s` pixels thick. The kept group takes what is left.
 */
export function narrowPlaces(
  sides: readonly { id: string; side: Side }[],
  box: Rect,
  s: number,
): NarrowPlaces {
  const on = (side: Side) => sides.filter((each) => each.side === side).map(({ id }) => id);
  const [left, right, top, bottom] = (['left', 'right', 'top', 'bottom'] as const).map(on);
  const inner = {
    x: box.x + left!.length * s,
    y: box.y + top!.length * s,
    w: Math.max(0, box.w - (left!.length + right!.length) * s),
    h: Math.max(0, box.h - (top!.length + bottom!.length) * s),
  };
  const strips: Record<string, Rect> = {};
  left!.forEach((id, i) => (strips[id] = { x: box.x + i * s, y: box.y, w: s, h: box.h }));
  right!.forEach(
    (id, i) => (strips[id] = { x: box.x + box.w - (i + 1) * s, y: box.y, w: s, h: box.h }),
  );
  top!.forEach((id, i) => (strips[id] = { x: inner.x, y: box.y + i * s, w: inner.w, h: s }));
  bottom!.forEach(
    (id, i) => (strips[id] = { x: inner.x, y: box.y + box.h - (i + 1) * s, w: inner.w, h: s }),
  );
  return { keep: inner, strips };
}

/** A group's or a split's name, as a label says it ("Side panel") and as a sentence does. */
export interface PlaceName {
  name: string;
  said: string;
}

/** What an edge says it resizes: its label, its tooltip's words, and the group it resizes. */
export interface EdgeName {
  label: string;
  resizes: string;
  controls: string | undefined;
  /** The node that Enter on the sash folds and brings back: the side it names first. */
  folds: string;
}

/** Whether a node is, or holds, the group with this id. */
const holds = (node: LayoutNode, id: string) => groupsOf(node).some((group) => group.id === id);

/**
 * A sash's name, for what it resizes. Beside the kept group, it is the other side's, as "Secondary
 * Side Bar width". Between two others, it names both, as "Sash between History and Proposed
 * Changes", or, where both show one thing, as "Sash between two groups that show Install".
 */
export function edgeName(
  layout: Layout,
  edge: Pick<GutterRects, 'splitId' | 'index' | 'dir'>,
  keep: string,
  nameOf: (node: LayoutNode) => PlaceName,
): EdgeName {
  const split = find(layout, edge.splitId)?.node;
  if (split?.type !== 'split') {
    throw new Error(`No split ${edge.splitId}`);
  }
  const a = must(split.children[edge.index], 'side');
  const b = must(split.children[edge.index + 1], 'side');
  const along = edge.dir === 'row' ? 'width' : 'height';
  const far = holds(a, keep) ? b : holds(b, keep) ? a : undefined;
  if (far) {
    const { name, said } = nameOf(far);
    return { label: `${name} ${along}`, resizes: said, controls: paneId(far.id), folds: far.id };
  }
  const [one, two] = [nameOf(a), nameOf(b)];
  const same = one.name === two.name;
  const resizes = same ? `two groups that show ${one.said}` : `${one.said} and ${two.said}`;
  return {
    label: `Sash between ${same ? resizes : `${one.name} and ${two.name}`}`,
    resizes,
    controls: paneId(a.id),
    folds: a.id,
  };
}
