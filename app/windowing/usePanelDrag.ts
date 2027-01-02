import { computed, ref, shallowRef, toRaw } from 'vue';
import type { Ref } from 'vue';
import { find, movePanel } from './layout.ts';
import type { DropTarget, Layout, Rect } from './layout.ts';
import { joinsAway, moveGroup } from './layout-commands.ts';
import { landedIn, windowRects } from './window-rects.ts';
import type { WindowFit } from './window-rects.ts';
import { dropTargetAt } from './layout-drag.ts';
import type { DropHit, DropRules } from './layout-drag.ts';
import { afterLeaving, groupOf } from './split-window.ts';
import { besideCarried, carriedName, COPY_LEAVES, describeDrop, LEAVES } from './drag.ts';
import { movePanels, splitsItself } from './layout-several.ts';
import type { DropPicture } from './drag.ts';
import { followPress, isElement } from './follow-press.ts';
import type { Point } from './follow-press.ts';
import { drawnTabs } from './drawn-tabs.ts';
import { WIDE } from './sizes.ts';

/** The panel of the tab pressed, and those of all the tabs chosen with it, itself among them. */
export interface CarriedTabs {
  kind: 'panel';
  panel: string;
  panels: readonly string[];
}

/** What a drag carries: the tab pressed, with any chosen with it, or a whole group by its tab bar. */
export type Carried = CarriedTabs | { kind: 'group'; groupId: string };

/** What a drag of a panel works on. */
export interface PanelDragOptions {
  layout: Ref<Layout>;
  /** What the window draws its layout by now: its box, its rem and its room. */
  fit: () => WindowFit;
  /** A panel's name, as the drop says what it carries. */
  title: (panel: string) => string;
  /** A group's name, as the drop says where the panel will land. */
  groupName: (layout: Layout, groupId: string) => string;
  /** The panels that a drag of a tab carries, where the person chose several (`useChosenTabs`). */
  carries?: (panel: string) => readonly string[];
  /**
   * What makes a copy of a tab, for a drop with the copy key held (`Point.copies`). With nothing
   * said, and for a panel that can't have a copy, such a drop moves the tab.
   */
  copies?: {
    /** Whether a panel can have a copy. */
    may: (panel: string) => boolean;
    /** Opens a copy of a panel, and gives the copy's panel, for the drop to land. */
    make: (panel: string) => string;
  };
  /** Where a carried panel may land, if not everywhere, by it and by all that the drag carries. */
  rules?: (panel: string, all: readonly string[]) => DropRules;
  /** Where a thing brought from outside the layout may land, if not everywhere. */
  bringRules?: DropRules;
  /**
   * The layout a drop makes of one panel. A copy lands in place of `was`, which stays. With nothing
   * said, it moves the panel there.
   */
  land?: (layout: Layout, panel: string, target: DropTarget, was: string) => Layout;
  /**
   * Chooses a tab dropped in the window, as a click on its tab does, once it has landed as its
   * group's active tab. With nothing said, the layout's active tab is all.
   */
  choose?: (panel: string) => void;
  /**
   * Gives a tab or a whole group dropped outside the window a window of its own, as a desktop app
   * can. With nothing said, a drop there leaves everything as it was. A group leaves only while
   * each of its tabs may.
   */
  leave?: (what: Carried, at: Point) => void;
  /**
   * Where tabs dropped outside the window land instead: another window of the app's, under that
   * point on the screen, with what a drop there does in words. With nothing there, it leaves.
   */
  elsewhere?: (what: CarriedTabs, at: Point) => Elsewhere | undefined;
}

/**
 * A drop in another window of the app's: what it does, in words, the drop itself, and the name of
 * the window, where the words show.
 */
export interface Elsewhere {
  says: string;
  /** Drops the carried tabs in that window. */
  drop: () => void;
  window: string;
}

const inside = (r: Rect, { x, y }: Point) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/**
 * The panel a carried thing finds its drop by: the panel, or the tab its group shows, or none for
 * an empty lasting group. Nothing for a group that is gone.
 */
function leadOf(now: Layout, what: Carried) {
  if (what.kind === 'panel') {
    return what.panel;
  }
  const node = find(now, what.groupId)?.node;
  return node?.type === 'group' ? (node.active ?? '') : null;
}

/**
 * A point of a press in another window of the app's, in this window's page: by where it is on the
 * screen, past this window's own top, the room its title bar takes.
 */
const inThisPage = (at: Point): Point => ({
  ...at,
  x: at.screenX - globalThis.screenX,
  y: at.screenY - globalThis.screenY - (globalThis.outerHeight - globalThis.innerHeight),
});

/**
 * Whether a press is in another window of the app's, as a tab in a window of its own, which this
 * one reads. Its element is of this page's kinds, as this page drew it there, so its document
 * tells where it is.
 */
function pressedAway(event: PointerEvent) {
  const pressed = event.currentTarget;
  return isElement(pressed) && pressed.ownerDocument !== document;
}

/**
 * Whether a drop on a target copies the tab. Among the tabs of its own group, it moves there, as in
 * VS Code.
 */
function copiesTo(
  { layout, copies }: PanelDragOptions,
  what: Carried,
  at: Point,
  target?: DropTarget,
) {
  if (what.kind === 'group' || !at.copies || copies?.may(what.panel) !== true) {
    return false;
  }
  const own = groupOf(toRaw(layout.value), what.panel)?.id;
  return !(target?.kind === 'tab' && target.groupId === own);
}

/** Where the carried would land at a point, by the layout of now. Nothing on its own group. */
function hitOf(options: PanelDragOptions, what: Carried, at: Point): DropHit | undefined {
  const { layout, fit, rules } = options;
  const now = toRaw(layout.value);
  const lead = leadOf(now, what);
  if (lead === null) {
    return undefined;
  }
  const all = what.kind === 'panel' ? what.panels : [lead];
  const rects = drawnTabs(windowRects(now, fit()));
  const hitFor = (panel: string) => dropTargetAt(now, rects, panel, at.x, at.y, rules?.(lead, all));
  if (what.kind === 'panel') {
    // A copy can go beside a tab alone in its group, so nothing there is the tab's own.
    const copy = copiesTo(options, what, at) ? hitFor('') : undefined;
    if (copy && copiesTo(options, what, at, copy.target)) {
      return copy;
    }
    const moved = hitFor(lead);
    return moved && splitsItself(now, all, moved.target) ? undefined : moved;
  }
  const hit = hitFor(lead);
  const target = hit?.target;
  if (target && joinsAway(now, what.groupId, target)) {
    return undefined;
  }
  return target && 'groupId' in target && target.groupId === what.groupId ? undefined : hit;
}

/**
 * Where a carried tab or group would land, what it is called, whether it leaves the window, and
 * what the window shows of it.
 */
function dropFinder(options: PanelDragOptions) {
  const { layout, fit, title, groupName, rules, leave, elsewhere } = options;
  const dropAt = (what: Carried, at: Point) => hitOf(options, what, at);

  /** Whether a panel may leave the window, and a group, while each of its panels may. */
  const may = (panel: string, all: readonly string[]) => rules?.(panel, all).leaves !== false;
  const mayLeave = (what: Carried) => {
    if (what.kind === 'panel') {
      return what.panels.every((panel) => may(panel, what.panels));
    }
    const node = find(toRaw(layout.value), what.groupId)?.node;
    return (
      node?.type === 'group' &&
      node.panels.length > 0 &&
      node.panels.every((panel) => may(panel, [panel]))
    );
  };

  /** Whether a release at a point leaves the window, for the app to give it one of its own. */
  const leaving = (what: Carried, at: Point) =>
    leave !== undefined && mayLeave(what) && !inside(fit().box, at);

  /**
   * Another window a tab lands in: outside this one, or anywhere a window of its own is, when the
   * press began in one. That window is in front, so the windows of their own come first.
   */
  const awayAt = (what: Carried, at: Point, front: boolean) =>
    what.kind === 'panel' && (front || !inside(fit().box, at)) ? elsewhere?.(what, at) : undefined;

  const named = (what: Carried) => {
    if (what.kind === 'panel') {
      return carriedName(what.panels, title);
    }
    const lead = leadOf(toRaw(layout.value), what);
    return lead ? title(lead) : groupName(toRaw(layout.value), what.groupId);
  };

  /** What the window shows of a drop at a point: where it lands, what it says, and where it goes. */
  function pictured(what: Carried, at: Point, front: boolean): DropPicture {
    const now = toRaw(layout.value);
    const away = awayAt(what, at, front);
    const hit = away ? undefined : dropAt(what, at);
    const copies = copiesTo(options, what, at, hit?.target);
    const goes = what.kind === 'panel' && !copies ? what.panels : [];
    const stays = goes.reduce(afterLeaving, now);
    const into = (id: string) => {
      const own = what.kind === 'panel' && groupOf(now, what.panel)?.id === id;
      return besideCarried(groupName(stays, id), named(what), own);
    };
    const says = leaving(what, at)
      ? copies
        ? COPY_LEAVES
        : LEAVES
      : describeDrop(hit, into, copies);
    return {
      rect: hit?.rect,
      marker: hit?.marker,
      says: away?.says ?? says,
      pointer: { x: at.x, y: at.y },
      title: named(what),
      ...(away ? { away: { window: away.window, screenX: at.screenX, screenY: at.screenY } } : {}),
    };
  }

  return { dropAt, leaving, awayAt, pictured };
}

/**
 * Shows where a thing from outside the layout, such as an item that a list's own drag carries, lands
 * at a point, and gives the place, for the app to open it there. Over a window of its own, `away`
 * gives what a drop there does and the window's name, and the words show in that window.
 */
function bringer(
  { layout, fit, groupName, bringRules }: PanelDragOptions,
  picture: Ref<DropPicture | undefined>,
) {
  return (
    title: string,
    at: Point,
    away?: Pick<Elsewhere, 'says' | 'window'>,
  ): DropTarget | undefined => {
    if (!globalThis.matchMedia(WIDE).matches) {
      return undefined;
    }
    const pointer = { x: at.x, y: at.y };
    if (away) {
      const { says, window } = away;
      const { screenX, screenY } = at;
      const over = { window, screenX, screenY };
      picture.value = { rect: undefined, marker: undefined, says, pointer, title, away: over };
      return undefined;
    }
    const now = toRaw(layout.value);
    const hit = dropTargetAt(now, drawnTabs(windowRects(now, fit())), '', at.x, at.y, bringRules);
    const says = describeDrop(hit, (id) => besideCarried(groupName(now, id), title, false));
    picture.value = hit && { rect: hit.rect, marker: hit.marker, says, pointer, title };
    return hit?.target;
  };
}

/** The drag of what comes in from outside the panels. */
const bringing = (
  options: PanelDragOptions,
  picture: Ref<DropPicture | undefined>,
  clear: () => void,
) => ({
  /** Shows where a drop lands, and gives the place. */
  bring: bringer(options, picture),
  /** Ends the drag, and takes its picture away. */
  letGo: clear,
});

/** Lands the carried tabs, or copies of them, and gives the panel that then shows. */
function landAll(
  options: PanelDragOptions,
  { panel, panels }: CarriedTabs,
  target: DropTarget,
  copied: boolean,
) {
  const { layout, fit, copies } = options;
  const land = options.land ?? ((now, each, to) => movePanel(now, each, to, fit().grows));
  const was = new Map(
    panels.map((each) => [copied && copies!.may(each) ? copies!.make(each) : each, each]),
  );
  const lead = [...was].find(([, each]) => each === panel)![0];
  const before = toRaw(layout.value);
  const next = movePanels(before, [...was.keys()], target, lead, (now, each, to) =>
    land(now, each, to, was.get(each)!),
  );
  const dropped = groupOf(next, lead)?.id ?? '';
  layout.value = landedIn(next, { before, dropped, target }, fit());
  return lead;
}

/** What a drag carries: the panel of the tab pressed, those of all its tabs, or a whole group. */
const carriedParts = (carried: Ref<Carried | undefined>) => ({
  carriedPanel: computed(() => (carried.value?.kind === 'panel' ? carried.value.panel : undefined)),
  carriedPanels: computed(() => (carried.value?.kind === 'panel' ? carried.value.panels : [])),
  carriedGroup: computed(() =>
    carried.value?.kind === 'group' ? carried.value.groupId : undefined,
  ),
});

/**
 * A drag of a tab, or of a whole editor group, to anywhere in a window of free splits
 * (`windowing/split-window.ts`), on the one press follower (`windowing/follow-press.ts`). A press
 * on a tab that moves a little way carries its panel. A press on the empty part of a tab bar
 * carries the whole group. The window shows where it will land and says so (`MagiciansPanelDrop`),
 * and a release puts it there: among a group's tabs, at the place the line shows, or in a new split
 * on any side of any group, at any depth, or along the window's edge. A release outside the window
 * gives it a window of its own, where the app can: a tab alone, or a whole group with all its tabs.
 * Over another window of the app's, the drop's words show in that window. Escape, or a release where
 * nothing takes it, leaves everything as it was. Only a wide window takes a drop: a narrow one
 * slides its groups over the document instead. A tab in a window of its own carries whatever that
 * window's width, while this window, which takes the drop, is wide. A press on one of several chosen
 * tabs carries them all, and a drop with the copy key held leaves the tabs and lands copies.
 */
export function usePanelDrag(options: PanelDragOptions) {
  const { layout, leave, choose } = options;
  const { dropAt, leaving, awayAt, pictured } = dropFinder(options);
  /** What a drag carries, while one does. */
  const carried = ref<Carried>();
  /** What the window shows of the drop, while a drag carries something. */
  const picture = shallowRef<DropPicture>();

  function draw(what: Carried, at: Point, front: boolean) {
    picture.value = pictured(what, at, front);
  }

  function clear() {
    carried.value = undefined;
    picture.value = undefined;
  }

  /** Lets go of what was carried: it lands where the picture said, leaves, or stays. */
  function drop(what: Carried, at: Point, front: boolean) {
    clear();
    const away = awayAt(what, at, front);
    if (away) {
      away.drop();
      return;
    }
    if (leaving(what, at)) {
      leave!(what, at);
      return;
    }
    const hit = dropAt(what, at);
    if (!hit) {
      return;
    }
    if (what.kind === 'group') {
      const { target } = hit;
      const before = toRaw(layout.value);
      const next = moveGroup(before, what.groupId, target, options.fit().grows);
      layout.value = landedIn(next, { before, dropped: what.groupId, target }, options.fit());
      return;
    }
    const shows = landAll(options, what, hit.target, copiesTo(options, what, at, hit.target));
    choose?.(shows);
  }

  /** Follows a press: a click stays one, and a drag carries what it pressed. */
  function follow(event: PointerEvent, what: Carried, click?: () => void) {
    if (!globalThis.matchMedia(WIDE).matches) {
      return;
    }
    const away = pressedAway(event);
    const read = (at: Point) => (away ? inThisPage(at) : at);
    followPress(event, {
      start: (at) => {
        carried.value = what;
        draw(what, read(at), away);
      },
      move: (at) => draw(what, read(at), away),
      drop: (at) => drop(what, read(at), away),
      cancel: clear,
      click,
    });
  }

  const carriesOf = (panel: string) => options.carries?.(panel) ?? [panel];

  /** Follows a press on a panel's tab. */
  const press = (event: PointerEvent, panel: string, click?: () => void) =>
    follow(event, { kind: 'panel', panel, panels: carriesOf(panel) }, click);

  /** Follows a press on the empty part of a group's tab bar, which carries the whole group. */
  const pressGroup = (event: PointerEvent, groupId: string) =>
    follow(event, { kind: 'group', groupId });

  return {
    carried,
    ...carriedParts(carried),
    picture,
    press,
    pressGroup,
    ...bringing(options, picture, clear),
  };
}
