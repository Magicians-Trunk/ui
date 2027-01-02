import { computed, onBeforeUnmount, onMounted, ref, toRaw } from 'vue';
import type { Ref } from 'vue';
import { activate, find, groupsOf, must } from './layout.ts';
import { collapse, restore } from './layout-fold.ts';
import type { Group, Layout, Rect, Side } from './layout.ts';
import type { Rects } from './layout-rects.ts';
import { drawnAt, groupOf, narrowPlaces, sideOf } from './split-window.ts';
import { resizeSplit } from './resize-split.ts';
import { BASE_REM, WIDE } from './sizes.ts';
import { remIn } from '../theme/rem.ts';
import { fitOf, foldedIn, showIn, stripHolding, stripPlace, windowRects } from './window-rects.ts';
import type { WindowFit } from './window-rects.ts';

/** The window's box under its title bar, `top` pixels high, which the panels share. */
const windowBox = (top = 0) => ({
  x: 0,
  y: top,
  w: globalThis.innerWidth,
  h: Math.max(0, globalThis.innerHeight - top),
});

/** Whether the window is wide enough now for the groups beside each other. */
export const besideNow = () => globalThis.matchMedia(WIDE).matches;

/** What a group of panels is in the window: its place, and the edge it is nearest. */
export interface PlacedGroup {
  group: Group;
  /** Whether it is the kept group, which holds the document. */
  keep: boolean;
  /**
   * Whether it shows as its strip, which the person folded or which folded for want of room. The
   * kept group never does in a narrow window, which it fills.
   */
  folded: boolean;
  /**
   * Where the window draws it, in pixels: where the layout puts it beside a wide window, and in a
   * narrow one, the kept group's whole window or another group's strip.
   */
  rect: Rect;
  /** The edge it folds toward, and slides over a narrow window from. The kept group has none. */
  side: Side | undefined;
  /** Whether its strip stands upright, with its name turned, as in a row. */
  upright: boolean;
}

/** What a window of free splits works with. */
export interface SplitWindowOptions {
  layout: Ref<Layout>;
  /** The id of the group kept open last, which holds the document. */
  keep: () => string;
  /** Whether groups fold by themselves when the window runs short of room. */
  fold: () => boolean;
  /** The height, in rem, that a group's fixed rows under its tab bar need. */
  rows?: (group: Group) => number;
  /** The height, in rem, of a group that is as tall as its content, its tab row included. */
  height?: WindowFit['height'];
  /** The least width, in rem, of a tab in a bar of these panels, as `leastTabOf` gives it. */
  leastTab?: WindowFit['leastTab'];
  /** How the tab bars show their pinned tabs. With nothing said, as other tabs. */
  pinned?: () => WindowFit['pinned'];
  /**
   * Whether a group takes the room that a folded part beside it leaves, as an editor area does. With
   * nothing said, every group does.
   */
  grows?: WindowFit['grows'];
  /** The height, in rem, of the window's own title bar over the panels. With nothing said, none. */
  titleBar?: number;
}

/**
 * Moves the sash between two groups, by a drag or by its keys (`resizeSplit`). Enter on it folds
 * the node it names, or brings it back, and a double-click gives the two parts beside it the same room.
 */
function edgeMover(layout: Ref<Layout>, fit: () => WindowFit) {
  const { start, move, end, by, even } = resizeSplit({
    layout: () => toRaw(layout.value),
    box: () => fit().box,
    fit: () => fitOf(fit()),
    commit: (next) => (layout.value = next),
  });
  return {
    /** Starts a drag of the sash at `index` in the split `splitId`. */
    start,
    /** Drags the sash `delta` pixels from where the drag started. */
    move,
    /** Ends the drag. A cancelled one puts back the split's weights and folds. */
    end,
    /** Moves a sash by `delta` pixels, as its keys do. */
    by,
    /** Folds the node `node` to its strip, or brings it back. */
    fold(node: string) {
      const raw = toRaw(layout.value);
      layout.value = find(raw, node)?.node.collapsed ? restore(raw, node) : collapse(raw, node);
    },
    /** Gives the two parts beside a sash the same room. */
    even,
  };
}

/**
 * Whether the group a panel is in shows as its strip, which the person folded or which folded
 * for want of room. The setter folds it, or brings it back on it, with room made for it. A panel
 * in a window of its own is in no group, and none folds.
 */
function foldedComputed(
  layout: Ref<Layout>,
  rects: Readonly<Ref<Rects>>,
  fit: () => WindowFit,
  panel: () => string,
) {
  return computed({
    get() {
      const group = groupOf(layout.value, panel());
      return group !== undefined && foldedIn(layout.value, rects.value, group.id);
    },
    set(now: boolean) {
      const raw = toRaw(layout.value);
      const group = groupOf(raw, panel());
      if (group) {
        layout.value = now ? collapse(raw, group.id) : showIn(raw, panel(), fit());
      }
    },
  });
}

/**
 * Whether the group a panel is in slides over a narrow window, as `over` holds. The setter slides
 * it over, or away.
 */
function overComputed(layout: Ref<Layout>, over: Ref<string | undefined>, panel: () => string) {
  return computed({
    get: () => over.value !== undefined && over.value === groupOf(layout.value, panel())?.id,
    set(now: boolean) {
      const group = groupOf(layout.value, panel());
      if (!group) {
        return;
      }
      const { id } = group;
      if (now) {
        layout.value = activate(toRaw(layout.value), panel());
        over.value = id;
      } else if (over.value === id) {
        over.value = undefined;
      }
    },
  });
}

/** Every group in the window, in the order the layout holds them, with its place in it. */
function placedGroups(
  now: Layout,
  drawn: Rects,
  { beside, kept, box }: { beside: boolean; kept: string; box: Rect },
): PlacedGroup[] {
  const all = groupsOf(now.root);
  const sides = all.flatMap(({ id }) =>
    id === kept ? [] : [{ id, side: sideOf(now, drawn, id, kept) }],
  );
  const narrow = narrowPlaces(sides, box, drawn.sizes.row);
  return all.map((group) => {
    const side = sides.find(({ id }) => id === group.id)?.side;
    // A group in a folded split shows as its share of the split's strip, which stands as it does.
    const strip = stripHolding(now, drawn, group.id);
    const inRow = find(now, group.id)?.parent?.dir !== 'column';
    const upright = beside ? (strip?.upright ?? inRow) : side === 'left' || side === 'right';
    const placed = strip ? stripPlace(now, strip, group.id) : drawnAt(now, drawn, group.id);
    const keep = group.id === kept;
    const rect = beside ? placed : keep ? narrow.keep : must(narrow.strips[group.id]);
    return {
      group,
      keep,
      folded: strip !== undefined && (beside || !keep),
      rect,
      side,
      upright,
    };
  });
}

/**
 * The window's size until the browser measures it, as a page prerendered on a server draws it.
 * The browser draws the page the same way once, so it takes up the server's page as it is, then
 * measures.
 */
const UNMEASURED = { w: 1024, h: 768 };

/**
 * A window of free splits (`windowing/split-window.ts`), drawn where `window-rects.ts` puts them.
 * Beside a wide window each group takes its share, and grows until the groups beside it reach their
 * least. Each group, and each split, folds to its strip from its tab bar, or by itself where the
 * window is too small for it. The kept group, the active editor group, folds last for want of
 * room. Below `PANES_BESIDE` the kept group fills the window, and each other group slides over it,
 * one at a time, from the strip it leaves at its edge. The panels share the whole window. What the
 * groups hold, and where the layout lives, are the app's.
 */
export function useSplitWindow({
  layout,
  keep,
  fold,
  pinned,
  titleBar = 0,
  ...sizes
}: SplitWindowOptions) {
  const top = titleBar * BASE_REM;
  const box = ref({ x: 0, y: top, w: UNMEASURED.w, h: UNMEASURED.h - top });
  const remPx = ref(BASE_REM);
  const measured = () => {
    remPx.value = remIn(document);
    box.value = windowBox(titleBar * remPx.value);
  };
  const fit = (): WindowFit => ({
    box: box.value,
    fold: fold(),
    keep: keep(),
    rem: remPx.value,
    ...sizes,
    pinned: pinned?.(),
  });
  const room = computed(() => ({ keep: keep(), fold: fold() }));
  const rects = computed(() => windowRects(layout.value, fit()));

  const edge = edgeMover(layout, fit);

  /** The group slid over a narrow window, if one is. */
  const over = ref<string>();
  /** Whether the groups sit beside each other, as the window is wide enough for now. */
  const wide = ref(false);
  /** A group slid over the window goes back beside it as the window grows wide enough for it. */
  function resized() {
    measured();
    wide.value = besideNow();
    if (wide.value) {
      over.value = undefined;
    }
  }
  onMounted(() => {
    resized();
    globalThis.addEventListener('resize', resized);
  });
  onBeforeUnmount(() => globalThis.removeEventListener('resize', resized));

  /**
   * Shows a panel in the window. Beside a wide window its group comes back with it as the tab that
   * shows, with room made for it. In a narrow one the group slides over.
   */
  function showPlaced(panel: string) {
    const raw = toRaw(layout.value);
    layout.value = besideNow() ? showIn(raw, panel, fit()) : activate(raw, panel);
    const { id } = groupOf(layout.value, panel)!;
    if (!besideNow() && id !== keep()) {
      over.value = id;
    }
  }

  const groups = computed(() =>
    placedGroups(layout.value, rects.value, { beside: wide.value, kept: keep(), box: box.value }),
  );
  /** The edges between the panels, which resize them. */
  const edges = computed(() => rects.value.gutters);

  return {
    box,
    /** What the window draws its layout by now: its box, its rem and its room. */
    fit,
    room,
    rects,
    edge,
    edges,
    wide,
    over,
    groups,
    /** Whether the group a panel is in shows as its strip (`foldedComputed`). */
    foldedOf: (panel: () => string) => foldedComputed(layout, rects, fit, panel),
    /** Whether the group a panel is in slides over a narrow window (`overComputed`). */
    overOf: (panel: () => string) => overComputed(layout, over, panel),
    /** Shows a panel in the window, with its group beside a wide window or over a narrow one. */
    showPlaced,
  };
}
