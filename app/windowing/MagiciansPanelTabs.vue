<script setup lang="ts">
/**
 * A place's tab strip, as the Trunk's frame and GrimSpec's side panels draw it. It has a tab for
 * each panel, each in a cell of its own. The active one has the page's colour and covers the line
 * under the bar, so it joins its panel. The place's buttons are at the end, past a line. Where the
 * frame has worked out each tab's place, the tab goes there. Otherwise each tab is as wide as its
 * name needs, and the tabs share the room left over. The arrow keys, Home and End go from tab to tab, as in any list of tabs.
 * They also reach a tab that the strip can't show now, which says why, but the strip doesn't show
 * it. A tab that closes also closes by Delete or a middle click, so its close button is for the
 * pointer alone. The button takes no focus, a screen reader does not get it, and the list holds
 * only tabs (APG Tabs). A press on a tab, or on the empty part of the bar, goes to the frame, which
 * carries the tab or the whole group (`usePanelDrag`), its place among the tabs included. Tabs that
 * the person can move also go a step along by Shift and an arrow. A tab with a symbol shows it before
 * its name. A strip too narrow for each name in full shows each of those symbols alone, never its cut
 * name (`useNamesFit`). A tab with no symbol, such as a document's, keeps its name. The focus ring goes
 * around the whole cell, so it is as wide beside a symbol as beside a name. A name that only stands in for a title shows in grey italic, and a screen
 * reader hears that it has no title. A tab that can't show now greys out, unless it is the one
 * that shows: its name in the dimmed text colour, which still reads at 4.5:1, and a symbol alone
 * as an icon-only button greys out (`ICON_DISABLED_LOOK`). A preview tab has its name in italics
 * after an eye, and a double click on it asks the app to keep it. A bar with more tabs than fit
 * scrolls sideways, and a button past its tabs lists them all (`PanelTabsList`). A press on a tab
 * that the bar cuts off scrolls it into sight, and the click after it never closes the tab. An app
 * puts the button that adds a tab in the `add` slot, right after the last tab. Pinned tabs come first
 * among the tabs that the app gives. They can be smaller than the others, or have a row of their own
 * over them, while the bar has both kinds. An app that gives the tabs `chosen` together lets the person
 * choose several, by a click with Command or Shift.
 */
import { computed, onBeforeUpdate, onUpdated, useTemplateRef } from 'vue';
import type { HowChosen } from './chosen-tabs.ts';
import MagiciansPanelCollapse from './MagiciansPanelCollapse.vue';
import { rowsOf } from './panel-tabs.ts';
import type { PanelTab, PinnedLook, TabSide, TabsListWords } from './panel-tabs.ts';
import PanelTabsRow from './PanelTabsRow.vue';
import { tabCell } from './tab-cell.ts';

const props = withDefaults(
  defineProps<{
    tabs: PanelTab[];
    active: string | null;
    /** What the list of tabs is called, for a screen reader. */
    label: string;
    /** The panel that has the focus, whose tab shows it when it is the active one. */
    focused?: string;
    /**
     * The panel whose tab shows that it is the active one of the whole app, such as the document that
     * the menus act on. It shows so also behind another tab, and while the focus is elsewhere.
     */
    marked?: string;
    /** The panel whose tab has a muted bar while it is the active one, as of another group of documents. */
    muted?: string;
    /** The panel whose tab a drag carries, or the panels of all that it carries. */
    carried?: string | readonly string[];
    /**
     * The panels whose tabs the person chose together, or none (`useChosenTabs`). With nothing said,
     * the bar lets no one choose several.
     */
    chosen?: readonly string[];
    /** Whether the place can collapse to a strip. With nothing said, it has no button for it. */
    canCollapse?: boolean;
    /** The keys that collapse it, as the app writes them, which end that button's tooltip. */
    collapseKeys?: string | undefined;
    /** Whether a press on a tab shows it. A frame that drags tabs says so itself. */
    showOnPress?: boolean;
    /**
     * Whether a right click on a tab asks for the tab's own menu, which the app shows as the
     * system's. Otherwise the page's usual right-click menu shows.
     */
    tabMenus?: boolean;
    /**
     * Whether the button of a bar whose tabs do not fit asks for the list of tabs, which the app
     * shows as the system's. An app that draws its panels as views over the page needs this, since
     * they cover a menu of the page. Otherwise the page's own menu shows.
     */
    ownList?: boolean;
    /** The words of that button, for a bar whose tabs are not the open tabs of a group. */
    list?: TabsListWords;
    /** Whether the tabs can move among themselves by Shift and an arrow. */
    movable?: boolean;
    /** How the pinned tabs show, as the frame that places the groups knows it too (`Fit`). */
    pinned?: PinnedLook;
  }>(),
  {
    focused: undefined,
    marked: undefined,
    muted: undefined,
    carried: undefined,
    chosen: undefined,
    canCollapse: undefined,
    collapseKeys: undefined,
    showOnPress: true,
    tabMenus: false,
    ownList: false,
    list: () => ({ label: 'Open tabs', says: 'Lists every open tab of this group' }),
    movable: false,
    pinned: () => ({}),
  },
);
const emit = defineEmits<{
  activate: [panel: string];
  /** The person chooses a tab with others, or alone again, which the app then shows. */
  select: [panel: string, how: HowChosen];
  press: [event: PointerEvent, panel: string];
  /** A press on the empty part of the bar, which can carry the whole group. */
  pressBar: [event: PointerEvent];
  close: [panel: string];
  /** A double click on a preview tab, which asks the app to keep it as a normal tab. */
  keep: [panel: string];
  /** A click on the pin of a pinned tab, which asks the app to unpin it. */
  unpin: [panel: string];
  collapse: [];
  /**
   * A right click on a tab, which asks for its menu at the pointer. The menu key asks for it too, and
   * gives where the tab is in the page, in pixels.
   */
  menu: [panel: string, at?: { x: number; y: number }];
  /**
   * A press on the button of the list of tabs, which asks for the app's own list, and the lower
   * left corner of the button in the page, in pixels. The app shows the tab that the person chooses
   * there, and calls `scrollTo` for it.
   */
  list: [at: { x: number; y: number }];
  /** A movable tab put before or after another. */
  move: [panel: string, target: string, side: TabSide];
}>();

const section = useTemplateRef<HTMLElement>('section');
const rowsShown = useTemplateRef<InstanceType<typeof PanelTabsRow>[]>('rowsShown');

const pins = computed(() => props.tabs.filter((tab) => tab.pinned));
/** The rows of the bar, each with its tabs and its name. The last one holds the bar's buttons. */
const rows = computed(() =>
  rowsOf(props.tabs.length, pins.value.length, props.pinned) === 2
    ? [
        { id: 'pinned', tabs: pins.value, label: `${props.label}, pinned` },
        { id: 'tabs', tabs: props.tabs.filter((tab) => !tab.pinned), label: props.label },
      ]
    : [{ id: 'tabs', tabs: props.tabs, label: props.label }],
);

/** Scrolls the row that has a tab as little as it takes to show the whole of it. */
function scrollTo(panel: string) {
  for (const row of rowsShown.value!) {
    row.scrollTo(panel);
  }
}
defineExpose({
  /** Scrolls the bar as little as it takes to show the whole of a tab, by its panel. */
  scrollTo,
});

/** Shows the tab that the person chose in the list, and scrolls to it, also where it shows now. */
function chosenInList(panel: string) {
  emit('activate', panel);
  scrollTo(panel);
}

/** Whether nothing of a page has the focus. */
const isUnfocused = ({ activeElement, body }: Document) => activeElement === body;
/** The tab with the focus as the bar is about to change. */
let focusedTab: string | undefined;
/**
 * A tab keeps the focus as the bar draws it in another place or row, as a move, Pin and Unpin do.
 * The browser takes the focus from a tab that goes from its place.
 */
onBeforeUpdate(() => {
  const bar = section.value;
  const focused = bar?.ownerDocument.activeElement;
  focusedTab = focused?.matches('[role=tab]')
    ? props.tabs.find(({ id }) => tabCell(bar!, id)?.contains(focused))?.id
    : undefined;
});
onUpdated(() => {
  const bar = section.value;
  // A bar can go from the page in the same update.
  if (bar && focusedTab !== undefined && isUnfocused(bar.ownerDocument)) {
    tabCell(bar, focusedTab)?.querySelector<HTMLElement>('[role=tab]')!.focus();
  }
});
</script>

<template>
  <section
    ref="section"
    data-slot="tab-bar"
    class="shrink-0 bg-muted shadow-[inset_0_-1px_0_var(--ui-border)]"
  >
    <PanelTabsRow
      v-for="row in rows"
      :key="row.id"
      ref="rowsShown"
      v-slot="{ overflows }"
      :tabs="row.tabs"
      :label="row.label"
      :class="row.id === 'pinned' && 'shadow-[inset_0_-1px_0_var(--ui-border)]'"
      :all="tabs"
      :active="active"
      :focused="focused"
      :marked="marked"
      :muted="muted"
      :carried="[carried ?? []].flat()"
      :chosen="chosen"
      :show-on-press="showOnPress"
      :tab-menus="tabMenus"
      :own-list="ownList"
      :list="list"
      :movable="movable"
      :pinned-size="pinned.size ?? 'normal'"
      :fitted="$slots.add !== undefined && row.id === 'tabs'"
      @activate="emit('activate', $event)"
      @select="(...asked) => emit('select', ...asked)"
      @press="(event, panel) => emit('press', event, panel)"
      @press-bar="emit('pressBar', $event)"
      @close="emit('close', $event)"
      @keep="emit('keep', $event)"
      @unpin="emit('unpin', $event)"
      @menu="(...asked) => emit('menu', ...asked)"
      @list="emit('list', $event)"
      @move="(...moved) => emit('move', ...moved)"
      @choose="chosenInList"
    >
      <template v-if="row.id === 'tabs'">
        <template v-if="$slots.add">
          <div class="flex shrink-0 items-center px-1 text-muted" data-slot="add-tab">
            <slot name="add" />
          </div>
          <div class="flex-1" data-slot="bar-rest" @pointerdown="emit('pressBar', $event)" />
        </template>
        <!-- Its line sits on the divider of a last tab that reaches it, so the two are never double. -->
        <div
          class="relative flex shrink-0 items-center gap-0.5 px-1 text-muted empty:hidden"
          :class="!overflows && '-ml-px border-l border-muted'"
          data-slot="bar-buttons"
        >
          <slot name="controls" />
          <MagiciansPanelCollapse
            v-if="canCollapse !== undefined"
            :can-collapse="canCollapse"
            :keys="collapseKeys"
            @collapse="emit('collapse')"
          />
        </div>
      </template>
    </PanelTabsRow>
  </section>
</template>
