<script setup lang="ts">
/**
 * A window for reading a set of pages, as GrimSpec's Help reads its docs and a docs site reads its
 * own, in the same frame as GrimSpec's project window: its title bar across the top
 * (`MagiciansTitleBar`), and under it the Pages panel beside the page, and, where the window gets a
 * `contents` slot, the page's own headings in a panel on the other side. Each is a group of the
 * Trunk's split window, with the Trunk's tab bar: a panel folds to its strip, slides over a narrow
 * window, and gives up width at its sash. The page is the editor area, which fills the rest. It has
 * one tab, or a tab for each page that the window keeps open. A page can bring panels of its own, in
 * place of its headings. While it shows, every panel moves by its tab too, and the window keeps that
 * page's layout apart from the others'.
 */
import type { DropTarget, Group, Layout, LayoutNode, Split } from '../windowing/layout.ts';
import { activate, createLayout, groupsOf } from '../windowing/layout.ts';
import { canCollapse, collapse } from '../windowing/layout-fold.ts';
import { useSplitWindow } from '../windowing/useSplitWindow.ts';
import type { PlacedGroup } from '../windowing/useSplitWindow.ts';
import type { PanelTab } from '../windowing/panel-tabs.ts';
import { placed } from '../windowing/press.ts';
import { metrics } from '../windowing/sizes.ts';
import MagiciansTitleBar from '../shell/MagiciansTitleBar.vue';
import MagiciansPanelPlace from '../windowing/MagiciansPanelPlace.vue';
import MagiciansPanelTabs from '../windowing/MagiciansPanelTabs.vue';
import MagiciansPaneEdge from '../windowing/MagiciansPaneEdge.vue';
import ReaderPanelHeight from './ReaderPanelHeight.vue';
import type ReaderDrag from './ReaderDrag.vue';
import type ReaderPanelTabs from './ReaderPanelTabs.vue';
import { computed, onMounted, ref, shallowRef, toRaw, useTemplateRef, watch } from 'vue';

/** A panel's name, what its tab shows, what its strip does, and what its sash says it resizes. */
interface Panel {
  label: string;
  shows: string;
  says: string;
  said: string;
}

/** A panel that a page brings: its id, which the `panel` slot gets, and where it starts. */
export interface ReaderPanel extends Panel {
  id: string;
  /**
   * Beyond the page, as the Secondary Side Bar, or along the window's bottom, as the Panel. One along
   * the bottom starts as tall as its content.
   */
  place: 'side' | 'bottom';
  /** Whether it starts folded to its strip. */
  folded?: boolean;
}

/** The pages that a window keeps open: what their tab bar is called, their tabs, and the one that shows. */
export interface OpenPages {
  label: string;
  tabs: PanelTab[];
  active: string;
}

const props = defineProps<{
  /** The window's name, in its title bar. */
  name: string;
  /** The Pages panel's name, what its tab shows, what its strip does, and what its sash says. */
  pagesPanel: Panel;
  /** The page's title, on its tab, and what its tab shows. */
  page: string;
  pageShows: string;
  /** The tabs of the open pages, where the window keeps more than the page that shows. */
  openPages?: OpenPages;
  /**
   * The page's headings' panel, as `pagesPanel` says, where the window has one. The `contents`
   * slot fills it. A page can go without: its page then draws over the panel's room, and nothing else
   * moves. The panel comes back as it was.
   */
  contentsPanel?: Panel;
  /**
   * The panels of the page that shows, where it brings its own in place of its headings. The
   * `panel` slot fills each. The window lays them out as the page first shows.
   */
  panels?: ReaderPanel[];
  /** Whether the window's own buttons stand over its title bar, in the desktop app on macOS. */
  inset?: boolean;
}>();
const emit = defineEmits<{
  /** The person chose the tab of an open page. */
  activate: [page: string];
  /** The person closed the tab of an open page. */
  close: [page: string];
}>();
const slots = defineSlots<{
  /** The window's name in its title bar, where the window draws it itself, such as a link home. */
  name?(): unknown;
  /** The window's own buttons, at the title bar's end. */
  'title-bar'?(): unknown;
  pages(): unknown;
  default(): unknown;
  contents?(): unknown;
  /** What fills a panel of `panels`, by its id. */
  panel?(props: { id: string }): unknown;
}>();

/** The Pages panel, the page, and the page's headings, as groups of the split window. */
const PAGES: Group = {
  type: 'group',
  id: 'pages',
  panels: ['pages'],
  active: 'pages',
  collapsed: false,
};
const PAGE: Group = {
  type: 'group',
  id: 'page',
  panels: [],
  active: null,
  collapsed: false,
  lasting: true,
};
const CONTENTS: Group = {
  type: 'group',
  id: 'contents',
  panels: ['contents'],
  active: 'contents',
  collapsed: false,
};

/** The pages' weight in the reader's split: a quarter of the width beside the page alone. */
const pagesShare = 16;
/** The page's weight in the reader's split. */
const pageShare = 48;
/** The weight of the page's headings in the reader's split, and of a panel that takes their place. */
const contentsShare = 14;
/**
 * The weight of a panel along the bottom beside that of the rest of the window. It asks for no room,
 * so the window draws the panel at its least, the height of its content.
 */
const bottomShare = 0.001;
/** The padding of a panel's body above and under its content, in rem, as its `p-2` makes it. */
const BODY_PADDING = 1;

/** Pages beside the page, about a quarter of the window's width, with the groups of `beyond` past it. */
const rowOf = (beyond: Group[]): Split => ({
  type: 'split',
  id: 'window',
  dir: 'row',
  children: structuredClone([PAGES, PAGE, ...beyond]),
  sizes: [pagesShare, pageShare, ...beyond.map(() => contentsShare)],
  collapsed: false,
});
/** A window of one tree of groups, with nothing in a drawer. */
const layoutOf = (root: Split): Layout => ({
  nextId: 1,
  root,
  drawers: createLayout().drawers,
  popped: [],
});
const ownGroup = ({ id, folded = false }: ReaderPanel): Group => ({
  type: 'group',
  id,
  panels: [id],
  active: id,
  collapsed: folded,
});

/** The layout with the panels that a page brings: some past the page, and some along the bottom. */
function layoutWith(panels: ReaderPanel[]): Layout {
  const at = (place: ReaderPanel['place']) =>
    panels.filter((panel) => panel.place === place).map(ownGroup);
  const row = rowOf(at('side'));
  const bottom = at('bottom');
  return layoutOf(
    bottom.length === 0
      ? row
      : {
          type: 'split',
          id: 'rows',
          dir: 'column',
          children: [row, ...bottom],
          sizes: [1, ...bottom.map(() => bottomShare)],
          collapsed: false,
        },
  );
}

/** Whether the window has the headings' panel on some page, and so its room in the layout. */
const hasContents = slots.contents !== undefined || props.contentsPanel !== undefined;
const plain = ref<Layout>(layoutOf(rowOf(hasContents ? [CONTENTS] : [])));
/** The layout of the page that brings its own panels, from when it first shows. */
const own = ref<Layout>();
watch(
  () => props.panels,
  (panels) => (own.value ??= panels && layoutWith(panels)),
  { immediate: true, flush: 'sync' },
);
/** Whether the page that shows brings its own panels, which move. */
const moves = computed(() => props.panels !== undefined);
const layout = computed<Layout>({
  get: () => (moves.value ? own.value! : plain.value),
  set: (next) => ((moves.value ? own : plain).value = next),
});
/** The height of the content of each panel that starts along the bottom, in rem. */
const contentHeights = ref<Record<string, number>>({});
/** How high a group is that is as tall as its content: its tab row, and its body with its padding. */
function heightOf({ active }: Group) {
  const content = active === null ? undefined : contentHeights.value[active];
  return content === undefined ? undefined : metrics.row + BODY_PADDING + content;
}
const { fit, groups, wide, over, edges, edge, showPlaced } = useSplitWindow({
  layout,
  keep: () => PAGE.id,
  fold: () => true,
  height: heightOf,
  titleBar: metrics.row,
});
/** Where the window draws a group, as a style. */
function placeOf({ rect }: PlacedGroup) {
  return { position: 'absolute', ...placed(rect) };
}
const contentsGroup = computed(() => groups.value.find(({ group }) => group.id === CONTENTS.id));
/** Whether the page goes without the headings' panel that the window has room for. */
const without = computed(() => !moves.value && hasContents && props.contentsPanel === undefined);
/** The groups that show, each in its place: all of them, but for the headings' of a page without. */
const shown = computed(() =>
  without.value ? groups.value.filter((each) => each !== contentsGroup.value) : groups.value,
);
/** Where the page draws: over the room of the headings' panel too, on a page that goes without it. */
function pagePlace(page: PlacedGroup) {
  if (!without.value) {
    return placeOf(page);
  }
  const { rect } = page;
  const { x, w } = contentsGroup.value!.rect;
  return placeOf({ ...page, rect: { ...rect, w: x + w - rect.x } });
}
/** The sashes, but for the one of a headings' panel that the page draws over, which is the last. */
const sashes = computed(() => (without.value ? edges.value.slice(0, -1) : edges.value));

// A panel slid over a narrow window goes once the reader picks a page in it, so the page shows.
watch(
  () => props.page,
  () => (over.value = undefined),
);

/** Changes the layout of the page that shows. */
const change = (to: (now: Layout) => Layout) => (layout.value = to(toRaw(layout.value)));

/** What the window says of a panel, by its id. */
function panelOf(id: string): Panel {
  if (id === 'pages') {
    return props.pagesPanel;
  }
  return id === 'contents' ? props.contentsPanel! : props.panels!.find((each) => each.id === id)!;
}
/** Where a panel of the page's own starts. */
const placeOfPanel = (id: string) => props.panels!.find((each) => each.id === id)!.place;
/** What the window says of a group: what it says of the panel that the group shows. */
const saidOf = (group: Group) => panelOf(group.active!);
const tabsOf = (group: Group): PanelTab[] =>
  group.panels.map((id) => ({ id, title: panelOf(id).label, says: panelOf(id).shows }));
/** The buttons of a strip that stands for more than one panel. */
const stripTabs = (group: Group) =>
  group.panels.length > 1
    ? group.panels.map((id) => ({ id, title: panelOf(id).label, says: panelOf(id).says }))
    : undefined;

/** The name of what a sash resizes: the panels on the side of it that has no page. */
function nameOf(node: LayoutNode) {
  const said = groupsOf(node)
    .filter(({ id }) => id !== PAGE.id)
    .map(saidOf);
  return {
    name: said.map((each) => each.label).join(', '),
    said: said.map((each) => each.said).join(' and '),
  };
}

/** A panel goes anywhere but among the page's own tabs. */
const accepts = (target: DropTarget) => target.kind !== 'tab' || target.groupId !== PAGE.id;
const RULES = { drawers: false, splits: true, accepts };
const titleOf = (id: string) => panelOf(id).label;
const groupName = (now: Layout, id: string) =>
  id === PAGE.id ? props.page : saidOf(groupsOf(now.root).find((each) => each.id === id)!).label;

/** What moves the panels, once a page that brings some has loaded it. */
const moving = shallowRef<{ tabs: typeof ReaderPanelTabs; drag: typeof ReaderDrag }>();
async function loadMoving() {
  if (moves.value && !moving.value) {
    const [tabs, drag] = await Promise.all([
      import('./ReaderPanelTabs.vue'),
      import('./ReaderDrag.vue'),
    ]);
    moving.value = { tabs: tabs.default, drag: drag.default };
  }
}
onMounted(loadMoving);
watch(moves, loadMoving);
const drag = useTemplateRef<InstanceType<typeof ReaderDrag>>('drag');

/** What a group's tab bar shows, whether its panels move or not. */
const barOf = (group: Group, beside: boolean) => ({
  label: saidOf(group).label,
  tabs: tabsOf(group),
  canCollapse: beside ? canCollapse(layout.value, group.id) : undefined,
  onActivate: (id: string) => change((now) => activate(now, id)),
  onCollapse: () => change((now) => collapse(now, group.id)),
});

/**
 * Where the parts stand in a browser with no scripts, which never measures its window: the page fills
 * it, beside Pages where there is room for both. Every other panel needs a script to open, so it hides.
 */
const UNSCRIPTED = {
  pages: 'noscript:bottom-0! noscript:h-auto! noscript:panes-beside:w-1/4!',
  page: 'noscript:right-0! noscript:bottom-0! noscript:h-auto! noscript:w-auto! noscript:panes-beside:left-1/4!',
  beside: 'noscript:hidden!',
};
/** How the parts look: a tab row on top, as every group of the window has, and a body that scrolls. */
const PANEL_LOOK = {
  header: 'flex shrink-0',
  body: 'flex min-h-0 flex-1 flex-col overflow-auto p-2',
};
const PAGE_LOOK = { header: 'flex shrink-0', body: 'flex min-h-0 flex-1 flex-col' };
</script>

<template>
  <div class="fixed inset-0 overflow-hidden">
    <MagiciansTitleBar :name="name" :inset="inset">
      <template v-if="slots.name" #name><slot name="name" /></template>
      <slot name="title-bar" />
    </MagiciansTitleBar>
    <template v-for="each in shown" :key="each.group.id">
      <MagiciansPanelPlace
        v-if="each.keep"
        :id="each.group.id"
        :class="UNSCRIPTED.page"
        :open="false"
        side="right"
        :upright="each.upright"
        :collapsed="false"
        :place="pagePlace(each)"
        :label="page"
        says=""
        :ui="PAGE_LOOK"
        fills
        role="main"
        :aria-label="page"
      >
        <template #header>
          <MagiciansPanelTabs
            v-if="openPages"
            :label="openPages.label"
            :tabs="openPages.tabs"
            :active="openPages.active"
            :marked="openPages.active"
            @activate="emit('activate', $event)"
            @close="emit('close', $event)"
          />
          <MagiciansPanelTabs
            v-else
            :label="page"
            :tabs="[{ id: 'page', title: page, says: pageShows }]"
            active="page"
          />
        </template>
        <slot />
      </MagiciansPanelPlace>
      <MagiciansPanelPlace
        v-else
        :id="each.group.id"
        :class="each.group.active === 'pages' ? UNSCRIPTED.pages : UNSCRIPTED.beside"
        :open="over === each.group.id"
        under-title-bar
        back-to-strip
        :side="each.side!"
        :upright="each.upright"
        :collapsed="each.folded"
        :place="placeOf(each)"
        :label="saidOf(each.group).label"
        :says="saidOf(each.group).says"
        :tabs="stripTabs(each.group)"
        :ui="PANEL_LOOK"
        :aria-label="saidOf(each.group).label"
        :role="each.group.active === 'pages' ? 'navigation' : 'complementary'"
        @update:open="over = undefined"
        @restore="showPlaced(each.group.active!)"
        @restore-tab="showPlaced"
      >
        <template #header="{ beside }">
          <component
            :is="moving.tabs"
            v-if="moves && moving"
            v-bind="barOf(each.group, beside)"
            :group="each.group"
            :layout="layout"
            :moves="beside && wide"
            :carried="drag?.carriedPanel"
            @change="change"
            @press="(event: PointerEvent, id: string) => drag!.press(event, id)"
            @press-bar="(event: PointerEvent) => drag!.pressGroup(event, each.group.id)"
          />
          <MagiciansPanelTabs
            v-else
            v-bind="barOf(each.group, beside)"
            :active="each.group.active"
          />
        </template>
        <slot v-if="each.group.active === 'pages'" name="pages" />
        <slot v-else-if="each.group.active === 'contents'" name="contents" />
        <ReaderPanelHeight
          v-else-if="placeOfPanel(each.group.active!) === 'bottom'"
          :key="each.group.active!"
          @height="contentHeights[each.group.active!] = $event / fit().rem"
        >
          <slot name="panel" :id="each.group.active!" />
        </ReaderPanelHeight>
        <slot v-else name="panel" :id="each.group.active!" />
      </MagiciansPanelPlace>
    </template>
    <template v-if="wide">
      <MagiciansPaneEdge
        v-for="each in sashes"
        :key="`${each.splitId}:${each.index}`"
        :edge="each"
        :layout="layout"
        keep="page"
        :name-of="nameOf"
        @start="edge.start(each.splitId, each.index)"
        @move="edge.move"
        @end="edge.end"
        @by="edge.by(each.splitId, each.index, $event)"
        @fold="edge.fold"
        @even="edge.even"
      />
    </template>
    <component
      :is="moving.drag"
      v-if="moves && moving"
      ref="drag"
      v-model="layout"
      :fit="fit"
      :title="titleOf"
      :group-name="groupName"
      :rules="RULES"
    />
  </div>
</template>
