<script setup lang="ts">
/**
 * A window for reading a set of pages, as GrimSpec's Help reads its docs and a docs site reads its
 * own, in the same frame as GrimSpec's project window: its title bar across the top
 * (`MagiciansTitleBar`), and under it the Pages panel beside the page, and, where the window gets a
 * `contents` slot, the page's own headings in a panel on the other side. Each is a group of the
 * Trunk's split window, with the Trunk's tab bar: a panel folds to its strip, slides over a narrow
 * window, and gives up width at its sash. The page is the editor area, which fills the rest. It has
 * one tab, or a tab for each page that the window keeps open.
 */
import type { Group, Layout, LayoutNode } from '../windowing/layout.ts';
import { createLayout } from '../windowing/layout.ts';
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
import { computed, ref, toRaw, watch } from 'vue';

/** A panel's name, what its tab shows, what its strip does, and what its sash says it resizes. */
interface Panel {
  label: string;
  shows: string;
  says: string;
  said: string;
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
/** The weight of the page's headings in the reader's split. */
const contentsShare = 14;

/** Pages beside the page, about a quarter of the window's width, and its headings beyond it. */
function readerLayout(withContents: boolean): Layout {
  return {
    nextId: 1,
    root: {
      type: 'split',
      id: 'window',
      dir: 'row',
      children: structuredClone(withContents ? [PAGES, PAGE, CONTENTS] : [PAGES, PAGE]),
      sizes: withContents ? [pagesShare, pageShare, contentsShare] : [pagesShare, pageShare],
      collapsed: false,
    },
    drawers: createLayout().drawers,
    popped: [],
  };
}

/** Whether the window has the headings' panel on some page, and so its room in the layout. */
const hasContents = slots.contents !== undefined || props.contentsPanel !== undefined;
const layout = ref<Layout>(readerLayout(hasContents));
const { groups, wide, over, edges, edge, showPlaced } = useSplitWindow({
  layout,
  keep: () => 'page',
  fold: () => true,
  titleBar: metrics.row,
});
/** A group of the window, where the layout has it. */
function groupOf(id: string) {
  return groups.value.find((each) => each.group.id === id);
}
/** Where the window draws a group, as a style. */
function placeOf({ rect }: PlacedGroup) {
  return { position: 'absolute', ...placed(rect) };
}
const pagesGroup = computed(() => groupOf('pages')!);
const shown = computed(() => groupOf('page')!);
const contentsGroup = computed(() => groupOf('contents'));
/** Whether the page goes without the headings' panel that the window has room for. */
const without = computed(() => hasContents && props.contentsPanel === undefined);
/** Where the page draws: over the room of the headings' panel too, on a page that goes without it. */
const pagePlace = computed(() => {
  if (!without.value) {
    return placeOf(shown.value);
  }
  const { rect } = shown.value;
  const { x, w } = contentsGroup.value!.rect;
  return placeOf({ ...shown.value, rect: { ...rect, w: x + w - rect.x } });
});
/** The sashes, but for the one of a headings' panel that the page draws over, which is the last. */
const sashes = computed(() => (without.value ? edges.value.slice(0, -1) : edges.value));

/**
 * Whether a panel slides over a narrow window. It slides out from its strip: its drawer only says
 * it has gone.
 */
function slidOver(id: string) {
  return computed({
    get: () => over.value === id,
    set: () => (over.value = undefined),
  });
}
// A panel slid over a narrow window goes once the reader picks a page in it, so the page shows.
watch(
  () => props.page,
  () => (over.value = undefined),
);
const pagesOpen = slidOver('pages');
const contentsOpen = slidOver('contents');

/** Folds a panel to its strip. */
function fold(id: string) {
  layout.value = collapse(toRaw(layout.value), id);
}

/** The name of what a sash resizes: the page's headings beyond the page, and Pages before it. */
function nameOf(node: LayoutNode) {
  const contents = node.id === 'contents' ? props.contentsPanel : undefined;
  const { label, said } = contents ?? props.pagesPanel;
  return { name: label, said };
}

/**
 * Where the parts stand in a browser with no scripts, which never measures its window: the page fills
 * it, beside Pages where there is room for both. On this page needs a script to open, so it hides.
 */
const UNSCRIPTED = {
  pages: 'noscript:bottom-0! noscript:h-auto! noscript:panes-beside:w-1/4!',
  page: 'noscript:right-0! noscript:bottom-0! noscript:h-auto! noscript:w-auto! noscript:panes-beside:left-1/4!',
  contents: 'noscript:hidden!',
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
    <MagiciansPanelPlace
      :id="pagesGroup.group.id"
      :class="UNSCRIPTED.pages"
      v-model:open="pagesOpen"
      under-title-bar
      side="left"
      :upright="pagesGroup.upright"
      :collapsed="pagesGroup.folded"
      :place="placeOf(pagesGroup)"
      :label="pagesPanel.label"
      :says="pagesPanel.says"
      :ui="PANEL_LOOK"
      :aria-label="pagesPanel.label"
      role="navigation"
      @restore="showPlaced('pages')"
    >
      <template #header="{ beside }">
        <MagiciansPanelTabs
          :label="pagesPanel.label"
          :tabs="[{ id: 'pages', title: pagesPanel.label, says: pagesPanel.shows }]"
          active="pages"
          :can-collapse="beside ? canCollapse(layout, 'pages') : undefined"
          @collapse="fold('pages')"
        />
      </template>
      <slot name="pages" />
    </MagiciansPanelPlace>
    <MagiciansPanelPlace
      :id="shown.group.id"
      :class="UNSCRIPTED.page"
      :open="false"
      side="right"
      :upright="shown.upright"
      :collapsed="false"
      :place="pagePlace"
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
      v-if="contentsGroup && contentsPanel"
      :id="contentsGroup.group.id"
      :class="UNSCRIPTED.contents"
      v-model:open="contentsOpen"
      under-title-bar
      side="right"
      :upright="contentsGroup.upright"
      :collapsed="contentsGroup.folded"
      :place="placeOf(contentsGroup)"
      :label="contentsPanel.label"
      :says="contentsPanel.says"
      :ui="PANEL_LOOK"
      :aria-label="contentsPanel.label"
      role="complementary"
      @restore="showPlaced('contents')"
    >
      <template #header="{ beside }">
        <MagiciansPanelTabs
          :label="contentsPanel.label"
          :tabs="[{ id: 'contents', title: contentsPanel.label, says: contentsPanel.shows }]"
          active="contents"
          :can-collapse="beside ? canCollapse(layout, 'contents') : undefined"
          @collapse="fold('contents')"
        />
      </template>
      <slot name="contents" />
    </MagiciansPanelPlace>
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
  </div>
</template>
