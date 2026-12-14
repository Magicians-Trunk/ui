/**
 * The check a layout passes as it comes back from where its app kept it. The Trunk's saved shell
 * and GrimSpec's kept panels read theirs with it, so neither trusts a shape the other would refuse.
 */
import { z } from 'zod';
import { allPanels } from './layout.ts';
import type { Layout, LayoutNode } from './layout.ts';

const common = { id: z.string(), collapsed: z.boolean() };
const Node: z.ZodType<LayoutNode> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.object({
      ...common,
      type: z.literal('group'),
      panels: z.array(z.string()),
      active: z.string().nullable(),
      lasting: z.boolean().optional(),
    }),
    z.object({
      ...common,
      type: z.literal('split'),
      dir: z.enum(['row', 'column']),
      children: z.array(Node),
      sizes: z.array(z.number()),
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
});

/** Whether a layout holds each panel once at most, in the window or in a window of its own. */
export function eachOnce(layout: Layout): boolean {
  const placed = [...allPanels(layout), ...layout.popped.map(({ panel }) => panel)];
  return new Set(placed).size === placed.length;
}

/** A kept layout, when it has a layout's shape and holds each panel once. Otherwise nothing. */
export function checkLayout(kept: unknown): Layout | undefined {
  const read = LayoutShape.safeParse(kept);
  return read.success && eachOnce(read.data) ? read.data : undefined;
}
