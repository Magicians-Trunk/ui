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
 * its tab row and the fixed rows under it need more. A strip's is its own thickness. A split's
 * least is what its children need, with one group of them left open where no split among them
 * stays open.
 */
export function leastOf(node: LayoutNode, dir: Direction, sizing: Sizing): number {
  const { px } = sizing;
  if (node.collapsed) {
    return px.row;
  }
  if (node.type === 'group') {
    return dir === 'row' ? px.least : Math.max(px.least, px.row + sizing.rows(node));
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

/**
 * How much of `free` each shown child of a split takes: shares by weight on one scale, each no
 * less than its least. Short of room for every least, each takes its least's share.
 */
export function lengths(node: Split, shown: number[], free: number, sizing: Sizing): number[] {
  const children = shown.map((i) => must(node.children[i]));
  const lo = children.map((child) => leastOf(child, node.dir, sizing));
  const weights = shown.map((i) => weightOf(node, i));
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
