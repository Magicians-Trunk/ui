import { metrics } from './sizes.ts';

/** A box on the screen, in pixels: its left, its top, its width and its height. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** An edge of the window that has a drawer. */
export type Edge = 'left' | 'right' | 'bottom';
/** A side of a group or of the window. */
export type Side = 'left' | 'right' | 'top' | 'bottom';
/** How a split lays out its parts: side by side in a row, or one over another in a column. */
export type Direction = 'row' | 'column';

/** An editor group: its tabs, the tab that shows, and whether it is folded to its strip. */
export interface Group {
  type: 'group';
  id: string;
  panels: string[];
  active: string | null;
  collapsed: boolean;
  /**
   * Whether it stays with no tabs left, as the editor area's group does, for a document to open
   * in. Any other group goes once its last tab leaves.
   */
  lasting?: boolean;
}

/** A split: its parts, side by side or one over another, with a weight for each. */
export interface Split {
  type: 'split';
  id: string;
  dir: Direction;
  children: LayoutNode[];
  sizes: number[];
  collapsed: boolean;
}

/** A part of the layout's tree: an editor group or a split. */
export type LayoutNode = Group | Split;

/** A drawer at an edge of the window: its tabs, the tab that shows, and whether it is out. */
export interface Drawer {
  panels: string[];
  active: string | null;
  open: boolean;
  /** Its width, or its height at the bottom, in rem. */
  size: number;
}

/** A window's place and size on the screen, in the system's points. */
export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A panel in a window of its own: where it came from, and where its window was last. Several can
 * share one window, as the tabs of its editor group (`layout-popped-windows.ts`).
 */
export interface Popped {
  panel: string;
  /** The group it left, or `drawer:` and the drawer's edge. */
  from: string;
  bounds?: Bounds;
  /** The window it is in, by its name, where that is not its own panel's: one it joined. */
  window?: string;
  /** Whether it is the tab its window shows. With none marked, the window shows its first. */
  shows?: boolean;
}

/**
 * Every panel in a window, as plain JSON: the tree of editor groups in splits, the drawers whose
 * tabs slide over the tree, and the windows of their own. Each operation takes a layout and returns
 * a new one, with no Electron, so a test, a save and a restore all read the window as data. A
 * split's sizes are weights among its open children, so a folded child comes back where it was. A
 * panel in a window of its own keeps its window's place and size, and the group it left.
 */
export interface Layout {
  nextId: number;
  root: LayoutNode;
  /** The group given the whole window, while one is, and the nodes folded for it. */
  maximized?: { group: string; folded: string[] };
  drawers: Record<Edge, Drawer>;
  popped: Popped[];
  /**
   * Where each panel's window was when it last came back into the window, so it opens there again
   * the next time it goes to a window of its own.
   */
  lastPlaces?: Record<string, Bounds>;
}

/** Where a panel can land. */
export type DropTarget =
  | { kind: 'tab'; groupId: string; index?: number }
  | { kind: 'split'; groupId: string; side: Side }
  | { kind: 'edge'; side: Side }
  | { kind: 'drawer'; edge: Edge };

/** Each edge of the window that has a drawer. */
export const edges: readonly Edge[] = ['left', 'right', 'bottom'];

/** `value`, which the caller knows is there: a miss is a mistake, not a state. */
export function must<T>(value: T | undefined, what = 'value'): T {
  if (value === undefined) {
    throw new Error(`No ${what}`);
  }
  return value;
}

/** What starts the id of a new group. */
export const GROUP_ID = 'g';
/** What starts the id of a new split. */
export const SPLIT_ID = 's';

/** A new id for the layout, with `prefix`, such as `g` for a group. It counts on in `state`. */
export const take = (state: Layout, prefix: string) => `${prefix}${state.nextId++}`;
const newGroup = (id: string, panels: string[]): Group => ({
  type: 'group',
  id,
  panels,
  active: panels[0] ?? null,
  collapsed: false,
});

const newDrawer = (): Drawer => ({
  panels: [],
  active: null,
  open: false,
  size: metrics.defaultDrawer,
});

/** A layout of one group of tabs, with empty drawers. */
export function createLayout(panels: string[] = []): Layout {
  return {
    nextId: 2,
    root: newGroup('g1', [...panels]),
    drawers: { left: newDrawer(), right: newDrawer(), bottom: newDrawer() },
    popped: [],
  };
}

/** A part of the layout's tree as a search finds it: the part, its split, and its place there. */
export interface Found {
  node: LayoutNode;
  parent: Split | undefined;
  index: number;
}

function walk(node: LayoutNode, visit: (found: Found) => void, parent?: Split, index = -1): void {
  visit({ node, parent, index });
  if (node.type === 'split') {
    node.children.forEach((child, i) => walk(child, visit, node, i));
  }
}

/** The part of the layout's tree with `id`, if there is one. */
export function find(state: Layout, id: string): Found | undefined {
  let hit: Found | undefined;
  walk(state.root, (found) => {
    if (found.node.id === id) {
      hit = found;
    }
  });
  return hit;
}

/** The id of every group and split in a part of the tree. */
export function idsOf(node: LayoutNode): string[] {
  const ids: string[] = [];
  walk(node, ({ node: n }) => ids.push(n.id));
  return ids;
}

/** Every editor group in a part of the tree, in the order the tree holds them. */
export function groupsOf(node: LayoutNode): Group[] {
  const groups: Group[] = [];
  walk(node, ({ node: n }) => {
    if (n.type === 'group') {
      groups.push(n);
    }
  });
  return groups;
}

/** What holds a panel: a group in the tree, or a drawer at its edge. */
export type Holder =
  | { kind: 'group'; holder: Group }
  | { kind: 'drawer'; edge: Edge; holder: Drawer };

/** Where a panel is: a group in the tree, or a drawer. */
export function locate(state: Layout, panel: string): Holder | undefined {
  const group = groupsOf(state.root).find((g) => g.panels.includes(panel));
  if (group) {
    return { kind: 'group', holder: group };
  }
  const edge = edges.find((e) => state.drawers[e].panels.includes(panel));
  return edge && { kind: 'drawer', edge, holder: state.drawers[edge] };
}

/** Every panel in the layout. */
export function allPanels(state: Layout): string[] {
  return [
    ...groupsOf(state.root).flatMap((g) => g.panels),
    ...edges.flatMap((e) => state.drawers[e].panels),
  ];
}

function removeFrom(holder: Group | Drawer, panel: string): void {
  const at = holder.panels.indexOf(panel);
  holder.panels.splice(at, 1);
  if (holder.active === panel) {
    holder.active = holder.panels[Math.min(at, holder.panels.length - 1)] ?? null;
  }
}

/**
 * Drops empty groups but lasting ones, unwraps one-child splits, and flattens a split in a split of
 * its direction.
 */
function normalizeNode(node: LayoutNode): LayoutNode | undefined {
  if (node.type === 'group') {
    return node.panels.length > 0 || node.lasting ? node : undefined;
  }
  const kept: { node: LayoutNode; size: number }[] = [];
  node.children.forEach((child, i) => {
    const normal = normalizeNode(child);
    if (normal) {
      kept.push({ node: normal, size: node.sizes[i] ?? 1 });
    }
  });
  const [first] = kept;
  if (!first) {
    return undefined;
  }
  if (kept.length === 1) {
    return first.node;
  }
  const flat = kept.flatMap(({ node: child, size }) => {
    if (child.type !== 'split' || child.dir !== node.dir || child.collapsed) {
      return [{ node: child, size }];
    }
    const sum = child.sizes.reduce((a, b) => a + b, 0);
    return child.children.map((grandchild, j) => ({
      node: grandchild,
      size: (size * must(child.sizes[j], 'size')) / sum,
    }));
  });
  node.children = flat.map((entry) => entry.node);
  node.sizes = flat.map((entry) => entry.size);
  // Something has to fill the space: an all-collapsed split gives up its last collapse.
  const last = node.children.at(-1);
  if (last && node.children.every((child) => child.collapsed)) {
    last.collapsed = false;
  }
  return node;
}

/** Puts back what a maximized group folded, and ends its hold on the window. */
export function unmaximize(state: Layout): void {
  for (const id of state.maximized?.folded ?? []) {
    const found = find(state, id);
    if (found) {
      found.node.collapsed = false;
    }
  }
  delete state.maximized;
}

/**
 * The whole window is the root's: it never folds. A maximized group that has gone puts back what
 * it folded.
 */
export function normalize(state: Layout): Layout {
  const root = normalizeNode(state.root);
  state.root = root ?? newGroup(take(state, GROUP_ID), []);
  if (state.maximized && !find(state, state.maximized.group)) {
    unmaximize(state);
  }
  state.root.collapsed = false;
  return state;
}

const sides: Record<Side, [Direction, 0 | 1]> = {
  left: ['row', 0],
  right: ['row', 1],
  top: ['column', 0],
  bottom: ['column', 1],
};

/**
 * Puts `fresh` on one side of a found node: in its split, where that runs the same way, or in a new
 * split round it.
 */
export function splitAround(state: Layout, found: Found, side: Side, fresh: LayoutNode): void {
  const [dir, after] = sides[side];
  const { node, parent, index } = found;
  if (parent?.dir === dir) {
    const half = (parent.sizes[index] ?? 1) / 2;
    parent.sizes[index] = half;
    parent.children.splice(index + after, 0, fresh);
    parent.sizes.splice(index + after, 0, half);
    return;
  }
  const wrap: Split = {
    type: 'split',
    id: take(state, SPLIT_ID),
    dir,
    children: after ? [node, fresh] : [fresh, node],
    sizes: [1, 1],
    collapsed: false,
  };
  if (parent) {
    parent.children[index] = wrap;
  } else {
    state.root = wrap;
  }
}

function showDrawer(state: Layout, edge: Edge): void {
  for (const e of edges) {
    state.drawers[e].open = e === edge;
  }
}

function insert(state: Layout, panel: string, target: DropTarget): void {
  if (target.kind === 'drawer') {
    const drawer = state.drawers[target.edge];
    drawer.panels.push(panel);
    drawer.active = panel;
    showDrawer(state, target.edge);
    return;
  }
  if (target.kind === 'edge') {
    const fresh = newGroup(take(state, GROUP_ID), [panel]);
    splitAround(state, { node: state.root, parent: undefined, index: -1 }, target.side, fresh);
    return;
  }
  const found = must(find(state, target.groupId), `group ${target.groupId}`);
  if (target.kind === 'split') {
    splitAround(state, found, target.side, newGroup(take(state, GROUP_ID), [panel]));
    return;
  }
  if (found.node.type === 'split') {
    throw new Error(`No group ${target.groupId}`);
  }
  found.node.panels.splice(target.index ?? found.node.panels.length, 0, panel);
  found.node.active = panel;
  found.node.collapsed = false;
}

/** Puts a panel that is not in the layout yet at `target`. */
export function addPanel(state: Layout, panel: string, target: DropTarget): Layout {
  const next = structuredClone(state);
  insert(next, panel, target);
  return normalize(next);
}

/** Puts a new panel beside `near` as a tab, in its group or drawer, or in the first group. */
export function addBeside(state: Layout, panel: string, near: string | undefined): Layout {
  const next = structuredClone(state);
  const at = near === undefined ? undefined : locate(next, near);
  const holder = at?.holder ?? must(groupsOf(next.root)[0], 'group');
  const index = near === undefined ? -1 : holder.panels.indexOf(near);
  holder.panels.splice(index < 0 ? holder.panels.length : index + 1, 0, panel);
  holder.active = panel;
  return reveal(next, panel);
}

/** Moves a panel to `target`. A split on its own lone group changes nothing. */
export function movePanel(state: Layout, panel: string, target: DropTarget): Layout {
  const next = structuredClone(state);
  const from = must(locate(next, panel), `panel ${panel}`);
  const onItself =
    from.kind === 'group' && 'groupId' in target && from.holder.id === target.groupId;
  if (onItself && target.kind === 'split' && from.holder.panels.length === 1) {
    return state;
  }
  // The tab's removal shifts the ones after it, so a place past it moves down by one.
  const landing: DropTarget =
    onItself && target.kind === 'tab' && target.index !== undefined
      ? {
          ...target,
          index: target.index - Number(from.holder.panels.indexOf(panel) < target.index),
        }
      : target;
  removeFrom(from.holder, panel);
  if (from.kind === 'drawer' && from.holder.panels.length === 0) {
    from.holder.open = false;
  }
  insert(next, panel, landing);
  return normalize(next);
}

/** Takes a panel out of the layout. */
export function removePanel(state: Layout, panel: string): Layout {
  const next = structuredClone(state);
  const from = locate(next, panel);
  if (!from) {
    return state;
  }
  removeFrom(from.holder, panel);
  if (from.kind === 'drawer' && from.holder.panels.length === 0) {
    from.holder.open = false;
  }
  return normalize(next);
}

function reveal(state: Layout, panel: string): Layout {
  const at = must(locate(state, panel), `panel ${panel}`);
  at.holder.active = panel;
  if (at.kind === 'drawer') {
    showDrawer(state, at.edge);
    return state;
  }
  // A move to a panel brings back whatever collapsed around it.
  unfoldAround(state, at.holder.id);
  return state;
}

/** Brings back a node and each split round it, in `state` itself. */
export function unfoldAround(state: Layout, id: string): void {
  for (let at = find(state, id); at; at = at.parent && find(state, at.parent.id)) {
    at.node.collapsed = false;
  }
}

/** Shows a panel: the active tab of its group, with its drawer open or its edge back. */
export function activate(state: Layout, panel: string): Layout {
  return reveal(structuredClone(state), panel);
}

/** Slides a drawer out or away. Only one drawer is out at a time. */
export function setDrawer(state: Layout, edge: Edge, open: boolean): Layout {
  const next = structuredClone(state);
  if (!open) {
    next.drawers[edge].open = false;
  } else if (next.drawers[edge].panels.length > 0) {
    showDrawer(next, edge);
  }
  return next;
}

/** The edge of the drawer that is out, if one is. */
export function openDrawer(state: Layout): Edge | undefined {
  return edges.find((e) => state.drawers[e].open);
}
