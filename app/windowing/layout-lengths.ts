/**
 * How a split shares its length among its children: which are open, the least length of each,
 * which fold for want of room, and the whole pixels each takes. `layout-rects.ts` places them.
 */
import { must } from './layout.ts';
import type { Direction, LayoutNode, Split } from './layout.ts';
import type { Room, Sizing } from './layout-rects.ts';

/**
 * Which children of a split the layout draws open, as the person left them. These are the ones not
 * collapsed or, with every one collapsed, the last, as something has to fill the space.
 */
export function openIn(node: Split): boolean[] {
  const open = node.children.map((child) => !child.collapsed);
  if (!open.includes(true) && open.length > 0) {
    open[open.length - 1] = true;
  }
  return open;
}

/** A split's weight for a child: its size, or an even share where it has none worth reading. */
export function weightOf(node: Split, i: number): number {
  const size = node.sizes[i];
  return size !== undefined && Number.isFinite(size) && size > 0 ? size : 1;
}

/**
 * The least length at which the layout draws a node along `dir`, with every group in it that it
 * can spare folded to its strip. A group's least is the base least, and its height is more where
 * its tab row and the fixed rows under it need more, or that of its content where it is as tall as
 * that. A strip's is its own thickness. A split's
 * least is what its children need, with one group of them left open where no split among them
 * stays open.
 */
export function leastOf(node: LayoutNode, dir: Direction, sizing: Sizing): number {
  const { px } = sizing;
  if (node.collapsed) {
    return px.row;
  }
  if (node.type === 'group') {
    return dir === 'row'
      ? px.least
      : (sizing.height(node) ??
          Math.max(px.least, px.row * sizing.tabRows(node.panels) + sizing.rows(node)));
  }
  const open = openIn(node);
  if (node.dir !== dir) {
    return Math.max(
      0,
      ...node.children.map((child, i) => (open[i] ? leastOf(child, dir, sizing) : px.row)),
    );
  }
  const gutters = (node.children.length - 1) * px.gutter;
  const parts = node.children.map((child, i) =>
    open[i] && child.type === 'split' ? leastOf(child, dir, sizing) : px.row,
  );
  const splitOpen = node.children.some((child, i) => open[i] && child.type === 'split');
  const groups = node.children.flatMap((child, i) =>
    open[i] && child.type === 'group' ? [leastOf(child, dir, sizing)] : [],
  );
  const kept = splitOpen ? 0 : Math.max(px.row, ...groups) - px.row;
  return gutters + parts.reduce((sum, part) => sum + part, 0) + kept;
}

/**
 * The groups of a split that fold to their strips because its room would leave one of them less
 * than its least. First to go are the groups that are not the one kept, and that come last, never
 * by their weights. So an edge that the person drags never swaps which group folds. A split child
 * never folds, as it gives up room inside itself. None folds where the room says not to, and the
 * layout draws the groups short of their least instead.
 */
export function squeezed(
  node: Split,
  open: boolean[],
  total: number,
  { keep, fold = true }: Room,
  sizing: Sizing,
): Set<number> {
  const folded = new Set<number>();
  if (!fold) {
    return folded;
  }
  const { px } = sizing;
  const need = () =>
    node.children.reduce(
      (sum, child, i) =>
        sum + (open[i] && !folded.has(i) ? leastOf(child, node.dir, sizing) : px.row),
      (node.children.length - 1) * px.gutter,
    );
  const kept = (i: number) => Number(must(node.children[i]).id === keep);
  const order = node.children
    .flatMap((child, i) => (open[i] && child.type === 'group' ? [i] : []))
    .toSorted((a, b) => kept(a) - kept(b) || b - a);
  const splitOpen = node.children.some((child, i) => open[i] && child.type === 'split');
  for (const i of splitOpen ? order : order.slice(0, -1)) {
    if (need() <= total) {
      break;
    }
    folded.add(i);
  }
  return folded;
}

/** A split as the layout draws it now, for a drag of one of its edges. */
export interface DrawnSplit {
  node: Split;
  /** The length of a child along the split, in pixels, or nothing for one drawn as its strip. */
  lengthOf: (i: number) => number | undefined;
  /** The split's own length, in pixels. */
  total: number;
  room: Room;
  sizing: Sizing;
}

/** What a drag of an edge opens: the folded child, the child that gives it room, and their lengths. */
export interface Opening {
  opens: number;
  gives: number;
  /** The opened child's length, in pixels. */
  length: number;
  /** What the giving child keeps, in pixels, or nothing where it folds to its strip. */
  left: number | undefined;
}

/**
 * What a drag of the edge after child `index` opens, once it is `delta` pixels from its start. The
 * folded child on the far side of the edge from the drag opens once the drag gives it its least. The
 * nearest open child on the other side gives the room, down to its own least. Where the split has
 * too little room for every open child and this one, the giving child folds instead, as `showRoom`
 * folds one. The kept group never folds for it, nor does a split, nor any child where the room says
 * that none folds.
 */
export function openingAt(
  { node, lengthOf, total, room, sizing }: DrawnSplit,
  index: number,
  delta: number,
): Opening | undefined {
  const { px } = sizing;
  const places = node.children.map((_, i) => i);
  const isOpen = (i: number) => lengthOf(i) !== undefined;
  const opens = delta < 0 ? index + 1 : index;
  const gives =
    delta < 0
      ? places.findLast((i) => i <= index && isOpen(i))
      : places.find((i) => i > index && isOpen(i));
  const child = node.children[opens];
  if (!child || isOpen(opens) || gives === undefined) {
    return undefined;
  }
  // The kept group comes back first, so nothing opens while it is short of room itself.
  const waits = (each: LayoutNode, i: number) =>
    each.id === room.keep && i !== opens && !each.collapsed && !isOpen(i);
  if (node.children.some(waits)) {
    return undefined;
  }
  /** The least of a child drawn open, as the last of a split whose children were all folded is too. */
  const leastAt = (i: number) =>
    leastOf({ ...must(node.children[i]), collapsed: false }, node.dir, sizing);
  const giver = must(node.children[gives]);
  const [least, giverLeast] = [leastAt(opens), leastAt(gives)];
  const dragged = px.row + Math.abs(delta);
  const both = px.row + must(lengthOf(gives));
  if (dragged < least) {
    return undefined;
  }
  const needed = places.reduce(
    (sum, i) => sum + (i === opens || isOpen(i) ? leastAt(i) : px.row),
    (places.length - 1) * px.gutter,
  );
  if (needed <= total || room.fold === false) {
    const length = Math.min(dragged, both - giverLeast);
    return length < least ? undefined : { opens, gives, length, left: both - length };
  }
  const folds = giver.type === 'group' && giver.id !== room.keep;
  const fits = needed - giverLeast + px.row <= total && both - px.row >= least;
  return folds && fits ? { opens, gives, length: both - px.row, left: undefined } : undefined;
}

/** The halvings that find a split's scale, past where a double tells them apart. */
const bisectionSteps = 64;

/** Whole pixels for `raw` lengths, that add up to `free`: the largest parts left over round up. */
function whole(raw: number[], free: number): number[] {
  const out = raw.map((each) => Math.floor(each));
  let left = free - out.reduce((a, b) => a + b, 0);
  const byPart = raw
    .map((each, k) => ({ k, part: each - Math.floor(each) }))
    .toSorted((a, b) => b.part - a.part);
  for (const { k } of byPart) {
    if (left <= 0) {
      break;
    }
    out[k] = must(out[k]) + 1;
    left -= 1;
  }
  if (left !== 0) {
    const k = out.indexOf(Math.max(...out));
    out[k] = Math.max(0, must(out[k]) + left);
  }
  return out;
}

/** The sum of some lengths or weights. */
export const sumOf = (parts: readonly number[]) => parts.reduce((sum, part) => sum + part, 0);

/** The weight of a split's whole length: of all its children, less what the folded ones owe. */
export const totalWeight = (node: Split) =>
  sumOf(node.children.map((_, i) => weightOf(node, i))) - (node.owed ?? 0);

/** The length that a split's children share, without the gutters between them. */
export const sharedLength = (node: Split, total: number, { px }: Sizing) =>
  Math.max(0, total - (node.children.length - 1) * px.gutter);

/**
 * The weights that a split's shown children share its length by. A folded child leaves the room that
 * its strip does not need to the children that grow (`Fit.grows`), so each other child keeps its
 * length. Where the shown ones are all of one kind, they share it by their own weights.
 */
function shownWeights(node: Split, shown: number[], shared: number, sizing: Sizing): number[] {
  const weights = shown.map((i) => weightOf(node, i));
  const grows = shown.map((i) => sizing.grows(must(node.children[i])));
  if (!grows.includes(true) || !grows.includes(false)) {
    return weights;
  }
  const growing = sumOf(weights.filter((_, k) => grows[k]));
  const strips = (node.children.length - shown.length) * sizing.px.row;
  const total = totalWeight(node);
  const left = total - sumOf(weights) - (strips > 0 ? (total * strips) / shared : 0);
  const more = Math.max(0, 1 + left / growing);
  return weights.map((each, k) => (grows[k] ? each * more : each));
}

/**
 * How much of a split's `total` length each shown child takes: shares by weight on one scale, each
 * no less than its least. Short of room for every least, each takes its least's share.
 */
export function lengths(node: Split, shown: number[], total: number, sizing: Sizing): number[] {
  const shared = sharedLength(node, total, sizing);
  const free = Math.max(0, shared - (node.children.length - shown.length) * sizing.px.row);
  const children = shown.map((i) => must(node.children[i]));
  const lo = children.map((child) => leastOf(child, node.dir, sizing));
  const weights = shownWeights(node, shown, shared, sizing);
  const sumLo = lo.reduce((a, b) => a + b, 0);
  if (sumLo >= free) {
    return whole(
      lo.map((each) => (each * free) / sumLo),
      free,
    );
  }
  const at = (scale: number) => weights.map((each, k) => Math.max(must(lo[k]), scale * each));
  const sum = (scale: number) => at(scale).reduce((a, b) => a + b, 0);
  let [low, high] = [0, 1];
  while (sum(high) < free) {
    high *= 2;
  }
  for (let step = 0; step < bisectionSteps; step++) {
    const mid = (low + high) / 2;
    if (sum(mid) < free) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return whole(at(high), free);
}
