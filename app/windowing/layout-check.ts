/**
 * The check a layout passes as it comes back from where its app kept it. The Trunk's saved shell
 * and GrimSpec's kept panels read theirs with it, so neither trusts a shape the other would refuse.
 */
import { z } from 'zod';
import { allPanels } from './layout.ts';
import { countOf, GROUP_ID, idsOf, SPLIT_ID, WINDOW_ID } from './layout-ids.ts';
import { windowOf } from './layout-popped.ts';
import type { Layout, LayoutNode } from './layout.ts';

const common = { id: z.string(), collapsed: z.boolean() };
const Node: z.ZodType<LayoutNode> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z
      .object({
        ...common,
        type: z.literal('group'),
        panels: z.array(z.string()),
        active: z.string().nullable(),
        lasting: z.boolean().optional(),
        preview: z.string().optional(),
      })
      .refine(({ panels, preview }) => preview === undefined || panels.includes(preview)),
    z.object({
      ...common,
      type: z.literal('split'),
      dir: z.enum(['row', 'column']),
      children: z.array(Node),
      sizes: z.array(z.number()),
      owed: z.number().positive().optional(),
    }),
  ]),
);
const Drawer = z.object({
  panels: z.array(z.string()),
  active: z.string().nullable(),
  open: z.boolean(),
  size: z.number(),
});

const Bounds = z.object({ x: z.int(), y: z.int(), width: z.int().min(1), height: z.int().min(1) });
const Popped = z.object({
  panel: z.string(),
  from: z.string(),
  bounds: Bounds.optional(),
  window: z.string().optional(),
  shows: z.boolean().optional(),
  preview: z.boolean().optional(),
});

/**
 * The shape of a layout: its tree of groups and splits, its three drawers, and its own windows.
 *
 * @public
 */
export const LayoutShape: z.ZodType<Layout> = z.object({
  nextId: z.int(),
  root: Node,
  drawers: z.object({ left: Drawer, right: Drawer, bottom: Drawer }),
  popped: z.array(Popped),
  maximized: z.object({ group: z.string(), folded: z.array(z.string()) }).optional(),
  lastPlaces: z.record(z.string(), Bounds).optional(),
  ties: z.record(z.string(), z.string()).optional(),
  pinned: z.array(z.string()).optional(),
  shares: z.record(z.string(), z.number().positive()).optional(),
});

/** Whether a layout holds each panel once at most, in the window or in a window of its own. */
export function eachOnce(layout: Layout): boolean {
  const placed = [...allPanels(layout), ...layout.popped.map(({ panel }) => panel)];
  return new Set(placed).size === placed.length;
}

/** What starts each id that the layout's count makes in its tree. */
const IN_TREE = [GROUP_ID, SPLIT_ID];

/** Whether the layout's count would come to `id`, as `take` makes one with `prefix`. */
function comesTo(layout: Layout, prefix: string, id: string): boolean {
  const count = countOf(id, prefix);
  return count !== undefined && count >= layout.nextId;
}

/**
 * Whether each group and split has an id of its own, and the layout's count is past every id that it
 * could make again, of a group, a split or a window.
 */
function idsApart(layout: Layout): boolean {
  const ids = idsOf(layout.root);
  return (
    new Set(ids).size === ids.length &&
    !ids.some((id) => IN_TREE.some((prefix) => comesTo(layout, prefix, id))) &&
    !layout.popped.some((each) => comesTo(layout, WINDOW_ID, windowOf(each)))
  );
}

/**
 * A kept layout, when it has a layout's shape, holds each panel once, and has no id twice, now or
 * with its next new part. Otherwise nothing.
 */
export function checkLayout(kept: unknown): Layout | undefined {
  const read = LayoutShape.safeParse(kept);
  return read.success && eachOnce(read.data) && idsApart(read.data) ? read.data : undefined;
}
