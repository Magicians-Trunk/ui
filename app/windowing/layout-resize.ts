/**
 * The sizes of what a layout shows: a sash that a person drags, the shares of a split, the room that
 * a panel takes to show, and a drawer's size.
 */
import { activate, find, locate, must, unfoldAround } from './layout.ts';
import { collapse } from './layout-fold.ts';
import type { DropTarget, Edge, Layout, Rect } from './layout.ts';
import {
  leastOf,
  openingAt,
  sharedLength,
  sumOf,
  totalWeight,
  weightOf,
} from './layout-lengths.ts';
import type { DrawnSplit } from './layout-lengths.ts';
import { computeRects, sizingOf } from './layout-rects.ts';
import type { Fit } from './layout-rects.ts';
import { setOwed } from './layout-rooms.ts';

/** A copy of a layout to change, and how it draws the split `splitId` now, if it does. */
function hold(state: Layout, splitId: string, box: Rect, fit: Fit) {
  const next = structuredClone(state);
  const node = find(next, splitId)?.node;
  const { nodes, strips } = computeRects(next, box, fit);
  const rect = nodes[splitId];
  if (node?.type !== 'split' || !rect) {
    return undefined;
  }
  const folded = new Set(strips.map(({ id }) => id));
  const along = (each: Rect) => (node.dir === 'row' ? each.w : each.h);
  const drawn: DrawnSplit = {
    node,
    lengthOf: (i) => {
      const { id } = must(node.children[i]);
      const child = nodes[id];
      return child && !folded.has(id) ? along(child) : undefined;
    },
    total: along(rect),
    room: fit.room ?? {},
    sizing: sizingOf(fit, next),
  };
  return { next, drawn };
}

/**
 * Gives a split the weights of what it shows, with `changed` lengths, in pixels, in place of some.
 * A child that shows no length keeps its weight, to open at it again, and so does the child `folds`,
 * which folds now. The children that grow (`Fit.grows`) show what the folded ones leave them too,
 * which is no weight of theirs. Where a drag takes that room from them, the folded ones owe it
 * (`Split.owed`).
 */
function weigh(drawn: DrawnSplit, changed: ReadonlyMap<number, number>, folds?: number): void {
  const { node, lengthOf, total, sizing } = drawn;
  const weights = node.children.map((_, i) => weightOf(node, i));
  const now = node.children.map((_, i) => lengthOf(i));
  const then = now.map((length, i) => (i === folds ? undefined : (changed.get(i) ?? length)));
  const grows = node.children.map((child) => sizing.grows(child));
  const shown = grows.filter((_, i) => then[i] !== undefined);
  if (!shown.includes(true) || !shown.includes(false)) {
    const own = weights.filter((_, i) => now[i] !== undefined);
    const unit = sumOf(own) / sumOf(now.map((length) => length ?? 0));
    node.sizes = weights.map((weight, i) => (then[i] === undefined ? weight : then[i] * unit));
    return;
  }
  const unit = totalWeight(node) / sharedLength(node, total, sizing);
  const folded = weights.filter((_, i) => then[i] === undefined);
  const growers = then.flatMap((length, i) =>
    grows[i] && length !== undefined
      ? [{ length, least: leastOf(must(node.children[i]), node.dir, sizing) }]
      : [],
  );
  const growing = sumOf(growers.map(({ length }) => length)) * unit;
  const least = sumOf(growers.map((each) => each.least)) * unit;
  const own = growing + folded.length * sizing.px.row * unit - sumOf(folded);
  const kept = folded.length > 0 ? Math.max(own, least) : own;
  node.sizes = weights.map((weight, i) => {
    const length = then[i];
    return length === undefined ? weight : length * unit * (grows[i] ? kept / growing : 1);
  });
  setOwed(node, kept - own);
}

/** The nearest open child on each side of an edge of a drawn split, with its length, if each side has one. */
function openBeside({ node, lengthOf }: DrawnSplit, index: number) {
  const open = node.children.flatMap((_, i) => (lengthOf(i) === undefined ? [] : [i]));
  const before = open.findLast((i) => i <= index);
  const after = open.find((i) => i > index);
  return before === undefined || after === undefined
    ? undefined
    : { before, after, sizeA: must(lengthOf(before)), sizeB: must(lengthOf(after)) };
}

/** Moves an edge of a drawn split between its open children, and says whether it moved. */
function resizeDrawn(drawn: DrawnSplit, index: number, delta: number): boolean {
  const { node, sizing } = drawn;
  const beside = openBeside(drawn, index);
  if (!beside) {
    return false;
  }
  const { before, after, sizeA, sizeB } = beside;
  const least = (i: number) => leastOf(must(node.children[i]), node.dir, sizing);
  const [leastA, leastB] = [least(before), least(after)];
  if (sizeA + sizeB < leastA + leastB) {
    return false;
  }
  const moved = Math.max(leastA - sizeA, Math.min(sizeB - leastB, delta));
  weigh(
    drawn,
    new Map([
      [before, sizeA + moved],
      [after, sizeB - moved],
    ]),
  );
  return true;
}

/**
 * Moves the edge between a split's children `index` and `index + 1`. It gives room from the nearest
 * open child on one side to the nearest on the other, past any folded ones. `delta` is the whole
 * distance from where the move started, in pixels, against the state from then, so it cannot
 * drift. Neither side goes below the least that the layout draws it at (`leastOf`). The split's
 * weights become what it shows. A child that folded for want of room keeps its weight, to open at
 * it again.
 */
export function resizeEdge(
  state: Layout,
  splitId: string,
  index: number,
  delta: number,
  box: Rect,
  fit: Fit = {},
): Layout {
  const held = hold(state, splitId, box, fit);
  return held && resizeDrawn(held.drawn, index, delta) ? held.next : state;
}

/** A drop that has landed: the layout before it, the group that it put down, and where. */
export interface Landing {
  before: Layout;
  dropped: string;
  target: DropTarget;
}

/**
 * The layout `next` that a drop makes, with the group that landed as long as the picture of the drop
 * showed it: half of the group that it landed beside. Only groups that grow (`Fit.grows`) can draw
 * it otherwise, since they take a folded part's room. Each other part keeps the length that it had.
 * Any room left over goes to the group landed beside, where it grows, or else to the others that do.
 */
export function landedHalf(
  next: Layout,
  { before, dropped, target }: Landing,
  box: Rect,
  fit: Fit,
): Layout {
  const was = computeRects(before, box, fit);
  const halved = fit.grows && target.kind === 'split' ? was.nodes[target.groupId] : undefined;
  const fresh = find(next, dropped);
  const held = halved && fresh?.parent && hold(next, fresh.parent.id, box, fit);
  if (!halved || target.kind !== 'split' || !held) {
    return next;
  }
  const { drawn } = held;
  const { node, sizing, lengthOf } = drawn;
  const along = (rect: Rect) => (node.dir === 'row' ? rect.w : rect.h);
  const folded = new Set(was.strips.map(({ id }) => id));
  const half = (along(halved) - sizing.px.gutter) / 2;
  const first = target.side === 'left' || target.side === 'top';
  const pair = [fresh.index, fresh.index + (first ? 1 : -1)];
  const open = node.children.flatMap((child, i) => {
    const now = lengthOf(i);
    const rect = folded.has(child.id) ? undefined : was.nodes[child.id];
    const length = pair.includes(i) ? half : rect ? along(rect) : now;
    return now === undefined || length === undefined ? [] : [{ i, now, length }];
  });
  const growing = open.filter(({ i }) => i !== fresh.index && sizing.grows(must(node.children[i])));
  const beside = open.filter(({ i }) => i === pair[1]);
  const takers = growing.length === 0 || growing.some(({ i }) => i === pair[1]) ? beside : growing;
  const rest = sumOf(open.map(({ now, length }) => now - length));
  const taking = sumOf(takers.map(({ length }) => length));
  const lengths = open.map(
    (each) => [each.i, each.length * (takers.includes(each) ? 1 + rest / taking : 1)] as const,
  );
  weigh(drawn, new Map(lengths));
  return held.next;
}

/**
 * Gives the two open children beside an edge of a split the same room, as a double-click on the edge
 * does. Every other child keeps its own.
 */
export function evenEdge(
  state: Layout,
  splitId: string,
  index: number,
  box: Rect,
  fit: Fit = {},
): Layout {
  const held = hold(state, splitId, box, fit);
  const beside = held && openBeside(held.drawn, index);
  return beside && resizeDrawn(held.drawn, index, (beside.sizeB - beside.sizeA) / 2)
    ? held.next
    : state;
}

/**
 * Drags the edge between a split's children `index` and `index + 1`. Between two open ones, it
 * resizes them as `resizeEdge` does. Beside a folded one, a drag away from it opens it, once the drag
 * gives it its least, and it then follows the pointer (`openingAt`). Until then, nothing moves.
 * `delta` is against the state from the drag's start, so a drag back folds it again.
 */
export function dragEdge(
  state: Layout,
  splitId: string,
  index: number,
  delta: number,
  box: Rect,
  fit: Fit = {},
): Layout {
  const held = hold(state, splitId, box, fit);
  if (!held) {
    return state;
  }
  const { next, drawn } = held;
  const { node, lengthOf } = drawn;
  const beside = [index, index + 1].filter((i) => i in node.children);
  if (beside.every((i) => lengthOf(i) !== undefined)) {
    return resizeDrawn(drawn, index, delta) ? next : state;
  }
  const opening = openingAt(drawn, index, delta);
  if (!opening) {
    return state;
  }
  const { opens, gives, length, left } = opening;
  unfoldAround(next, must(node.children[opens]).id);
  weigh(
    drawn,
    new Map([[opens, length], ...(left === undefined ? [] : [[gives, left] as const])]),
    left === undefined ? gives : undefined,
  );
  const { id } = must(node.children[opens]);
  must(node.children[gives]).collapsed = left === undefined;
  // The others that folded for want of room would take this one's: they fold for good, until it shows.
  return roomFor(next, id, box, fit);
}

/** The weight and the fold of each child of a split. */
export interface SplitShares {
  splitId: string;
  /** What its folded children owe (`Split.owed`). */
  owed: number;
  children: { id: string; size: number; collapsed: boolean }[];
}

/** The weight and the fold of each child of the split `splitId`: of none, where it is no split. */
export function sharesOf(state: Layout, splitId: string): SplitShares {
  const node = find(state, splitId)?.node;
  const children =
    node?.type === 'split'
      ? node.children.map(({ id, collapsed }, i) => ({ id, size: weightOf(node, i), collapsed }))
      : [];
  return { splitId, owed: (node?.type === 'split' && node.owed) || 0, children };
}

/**
 * Puts back the weight and the fold of each child of a split, and changes nothing else. A child that
 * has closed since stays closed. One that has left the split, as the split goes with its last
 * other child, gets back its fold alone. The whole window never folds.
 */
export function putSharesBack(state: Layout, { splitId, owed, children }: SplitShares): Layout {
  const next = structuredClone(state);
  const split = find(next, splitId)?.node;
  if (split?.type === 'split') {
    setOwed(split, owed);
  }
  for (const { id, size, collapsed } of children) {
    const found = find(next, id);
    if (!found?.parent) {
      continue;
    }
    found.node.collapsed = collapsed;
    if (found.parent.id === splitId) {
      found.parent.sizes[found.index] = size;
    }
  }
  return next;
}

/**
 * Shows a panel as the person asks for it (`activate`). Where the window has too little room to
 * show its group at its least, it makes room. First the groups beside it that folded for want of
 * room fold for good, which shows nothing new. Then those it shares its split with fold to their
 * strips, from the end, until it shows. The group that the room keeps never folds for it, nor
 * does a split beside it.
 */
export function showRoom(state: Layout, panel: string, box: Rect, fit: Fit = {}): Layout {
  const next = activate(state, panel);
  const at = must(locate(next, panel));
  return at.kind === 'group' ? roomFor(next, at.holder.id, box, fit) : next;
}

/**
 * Shows a group, with each split round it, as a command to show a part of the window does. It
 * makes room for it as `showRoom` does.
 */
export function showGroupRoom(state: Layout, groupId: string, box: Rect, fit: Fit = {}): Layout {
  const next = structuredClone(state);
  unfoldAround(next, groupId);
  const shown = must(find(next, groupId)).node;
  return shown.type === 'group' && shown.active !== null ? roomFor(next, groupId, box, fit) : next;
}

/** Folds what shares a split with the node `id`, as `showRoom` says, until it shows. */
function roomFor(state: Layout, id: string, box: Rect, fit: Fit): Layout {
  let next = state;
  for (;;) {
    const rects = computeRects(next, box, fit);
    // Shown, it and every split round it are open: only room can fold it now.
    if (!rects.strips.some((strip) => strip.id === id)) {
      return next;
    }
    const parent = must(find(next, id)?.parent);
    const open = new Set(rects.groups.map((each) => each.id));
    const folded = new Set(rects.strips.filter((each) => each.squeezed).map((each) => each.id));
    const beside = parent.children.filter(
      (child) => child.type === 'group' && child.id !== id && child.id !== fit.room?.keep,
    );
    const giving =
      beside.find((child) => folded.has(child.id)) ??
      beside.findLast((child) => open.has(child.id));
    if (!giving) {
      return next;
    }
    next = collapse(next, giving.id);
  }
}

/** Sets a drawer's size, in rem. The rects work out what the window has room for. */
export function resizeDrawer(state: Layout, edge: Edge, size: number): Layout {
  const next = structuredClone(state);
  next.drawers[edge].size = size;
  return next;
}
