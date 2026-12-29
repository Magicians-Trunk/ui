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
 * its name. Where every tab has one, a strip too narrow for each name in full shows the symbols
 * alone, never a cut name (`useNamesFit`). A name that only stands in for a title shows in grey italic, and a screen
 * reader hears that it has no title. A tab that can't show now greys out, unless it is the one
 * that shows: its name in the dimmed text colour, which still reads at 4.5:1, and a symbol alone
 * as an icon-only button greys out (`ICON_DISABLED_LOOK`). A preview tab has its name in italics
 * after an eye, and a double click on it asks the app to keep it. A bar with more tabs than fit
 * scrolls sideways, and a button past its tabs lists them all (`PanelTabsList`). A press on a tab
 * that the bar cuts off scrolls it into sight, and the click after it never closes the tab. An app
 * puts the button that adds a tab in the `add` slot, right after the last tab.
 */
import UIcon from '@nuxt/ui/components/Icon.vue';
import USkeleton from '@nuxt/ui/components/Skeleton.vue';
import { computed, nextTick, useTemplateRef } from 'vue';
import { leastTabOf } from './panel-tabs.ts';
import type { PanelTab, TabSide, TabsListWords } from './panel-tabs.ts';
import PanelTabsList from './PanelTabsList.vue';
import { metrics } from './sizes.ts';
import { tabCell } from './tab-cell.ts';
import { ACTIVE_BAR, heardOf, MUTED_BAR, nameLook, PREVIEW_ICON } from './tab-marks.ts';
import { useNamesFit } from './useNamesFit.ts';
import { useScrolledPress } from './useScrolledPress.ts';
import { useTabsOverflow } from './useTabsOverflow.ts';
import { ICON_DISABLED_LOOK } from '../theme/disabled-look.ts';
import MagiciansPanelCollapse from './MagiciansPanelCollapse.vue';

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
    /** The panel whose tab a drag carries. */
    carried?: string;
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
  }>(),
  {
    focused: undefined,
    marked: undefined,
    muted: undefined,
    carried: undefined,
    canCollapse: undefined,
    collapseKeys: undefined,
    showOnPress: true,
    tabMenus: false,
    ownList: false,
    list: () => ({ label: 'Open tabs', says: 'Lists every open tab of this group' }),
    movable: false,
  },
);
const emit = defineEmits<{
  activate: [panel: string];
  press: [event: PointerEvent, panel: string];
  /** A press on the empty part of the bar, which can carry the whole group. */
  pressBar: [event: PointerEvent];
  close: [panel: string];
  /** A double click on a preview tab, which asks the app to keep it as a normal tab. */
  keep: [panel: string];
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

/**
 * The widths of the tabs, when the frame leaves them to the strip. Each is as wide as its name needs,
 * between the bar's least width (`leastTabOf`) and the layout's `maxTab`, and the tabs share the
 * room left over.
 */
const shared = computed(() => ({
  '--tab-least': `${leastTabOf(props.tabs)}rem`,
  '--tab-most': `${metrics.maxTab}rem`,
}));

/** Whether a tab can show now: one that the list refuses stays in its place, and says why. */
const showable = (panel: string) =>
  props.tabs.find(({ id }) => id === panel)?.refused === undefined;
const activate = (panel: string) => showable(panel) && emit('activate', panel);

/** The bar along the top of a tab, if it has one. */
function barOf(panel: string) {
  const shows = panel === props.active;
  if (panel === props.marked || (shows && panel === props.focused)) {
    return ACTIVE_BAR;
  }
  return shows && panel === props.muted ? MUTED_BAR : undefined;
}

function shown(event: MouseEvent, panel: string) {
  if (props.showOnPress && event.button === 0) {
    activate(panel);
  }
}
/** A click from the keyboard, Return or Space, shows the tab. The pointer's click is its press. */
function clicked(event: MouseEvent, panel: string) {
  if (event.detail === 0) {
    activate(panel);
  }
}

/** With a button after the last tab, the list is only as wide as its tabs, and the bar's rest is empty. */
const listWidth = computed(() => `${props.tabs.length * metrics.maxTab}rem`);

const strip = useTemplateRef<HTMLElement>('strip');
const more = useTemplateRef<HTMLElement>('more');
const { scrolled, isUnder } = useScrolledPress(strip);
const { overflows, scrollTo } = useTabsOverflow({
  strip,
  button: more,
  tabs: () => props.tabs,
  active: () => props.active,
  scrolled,
});
defineExpose({
  /** Scrolls the bar as little as it takes to show the whole of a tab, by its panel. */
  scrollTo,
});
/** Asks for the app's own list of tabs, under the button. */
function askedForList() {
  const { left, bottom } = more.value!.querySelector('button')!.getBoundingClientRect();
  emit('list', { x: left, y: bottom });
}
/** Shows the tab that the person chose in the list, and scrolls to it, also where it shows now. */
function chosen(panel: string) {
  activate(panel);
  scrollTo(panel);
}

const namesFit = useNamesFit(
  strip,
  () => props.tabs,
  () => props.active,
);
/** Whether the tabs show their symbols, for want of room for their names. */
const symbols = computed(() => !namesFit.value && props.tabs.every(({ symbol }) => symbol));
/**
 * The close button of a tab that is not the chosen one, which shows under the pointer. Beside names it
 * lies over the end of the tab's own, so it takes no room and nothing moves as it shows. Beside
 * symbols it keeps its room, so it never covers one.
 */
const closeLook = computed(() => [
  'opacity-0 group-hover:opacity-100',
  !symbols.value && 'pointer-events-none absolute right-1 bg-muted group-hover:pointer-events-auto',
]);
/** A tab's name where its symbol stands for it, which also says that it is a preview. */
const symbolName = (tab: PanelTab) => (tab.preview ? `${tab.title} (preview)` : tab.title);
/** A tab's tooltip: why it waits, or what it does. With its symbol alone, its name comes first. */
function tooltipOf(tab: PanelTab) {
  if (tab.refused !== undefined) {
    return tab.refused;
  }
  if (!symbols.value) {
    return tab.says ?? tab.title;
  }
  return tab.says === undefined ? symbolName(tab) : `${symbolName(tab)}. ${tab.says}`;
}
/** The button of a tab, by the panel it shows. */
const buttonOf = (panel: string) =>
  tabCell(strip.value!, panel)!.querySelector<HTMLElement>('[role=tab]')!;

/** Moves a tab a step along, past the one beside it, and keeps the focus on it. */
async function shift(panel: string, step: -1 | 1) {
  const beside = props.tabs[props.tabs.findIndex(({ id }) => id === panel) + step];
  if (!beside) {
    return;
  }
  emit('move', panel, beside.id, step < 0 ? 'before' : 'after');
  await nextTick();
  buttonOf(panel).focus();
}

/** A press on the bar itself, past its tabs. */
function barPressed(event: PointerEvent) {
  if (event.target === event.currentTarget) {
    emit('pressBar', event);
  }
}

/** The step Shift and an arrow move a tab. */
const SHIFTS: Partial<Record<string, -1 | 1>> = { ArrowLeft: -1, ArrowRight: 1 };

/** What a tab's keys do besides stepping: Delete closes one that closes, Shift moves one. */
function keyed(event: KeyboardEvent, tab: PanelTab) {
  if (tab.closable && ['Delete', 'Backspace'].includes(event.key) && !event.shiftKey) {
    event.preventDefault();
    if (tab.refused === undefined) {
      closed(tab);
    }
    return true;
  }
  const step = SHIFTS[event.key];
  if (!props.movable || !event.shiftKey || step === undefined) {
    return false;
  }
  event.preventDefault();
  void shift(tab.id, step);
  return true;
}

function stepped(event: KeyboardEvent) {
  const buttons = [...strip.value!.querySelectorAll<HTMLElement>('[role=tab]')];
  const at = buttons.findIndex((button) => button === event.target);
  if (at === -1 || keyed(event, props.tabs[at]!)) {
    return;
  }
  const last = buttons.length - 1;
  const to: Record<string, number> = {
    ArrowLeft: at === 0 ? last : at - 1,
    ArrowRight: at === last ? 0 : at + 1,
    Home: 0,
    End: last,
  };
  const next = to[event.key];
  if (next === undefined) {
    return;
  }
  event.preventDefault();
  buttons[next]!.focus();
  activate(props.tabs[next]!.id);
}

function rightClicked(event: MouseEvent, panel: string) {
  if (!props.tabMenus) {
    return;
  }
  event.preventDefault();
  // A pointer sends its right button, or Control with a click on a Mac. A key sends neither.
  if (event.button === 0 && !event.ctrlKey) {
    emit('menu', panel, { x: event.clientX, y: event.clientY });
  } else {
    emit('menu', panel);
  }
}

function closed(tab: PanelTab) {
  if (tab.closeRefused === undefined) {
    emit('close', tab.id);
  }
}

/** A click on a close button, unless the press on the tab put the button under the pointer. */
const closeClicked = (tab: PanelTab) => !isUnder() && closed(tab);
/** A double click that ends on that button is one on the tab, which keeps a preview. */
const closeDoubleClicked = (tab: PanelTab) => isUnder() && kept(tab);
function kept(tab: PanelTab) {
  if (tab.preview) {
    emit('keep', tab.id);
  }
}

/** Whether Delete closes a tab now: one that closes, does not wait, and nothing keeps open. */
const closesByKey = (tab: PanelTab) =>
  tab.closable === true && tab.refused === undefined && tab.closeRefused === undefined;
/**
 * What a screen reader hears of a tab besides its name: what kind of tab it is, then why it waits,
 * or that Delete closes it. A symbol's own name says that its tab is a preview.
 */
const describedAs = (tab: PanelTab) =>
  heardOf(
    symbols.value ? { ...tab, preview: false } : tab,
    tab.refused ?? (closesByKey(tab) ? 'Delete closes it.' : undefined),
  );
</script>

<template>
  <section
    data-slot="tab-bar"
    class="flex h-(--windowing-row) shrink-0 bg-muted shadow-[inset_0_-1px_0_var(--ui-border)]"
  >
    <!-- The bar draws the line under it inside itself, so the chosen tab's own fill covers it. A
      scrollbar would cover half of the tabs, so the bar has none, and the list reaches every tab. -->
    <div
      ref="strip"
      role="tablist"
      :aria-label="label"
      class="relative flex min-w-0 self-stretch overflow-x-auto overflow-y-hidden [scrollbar-width:none]"
      :class="!$slots.add && 'flex-1'"
      :style="$slots.add ? { flex: `0 1 ${listWidth}` } : undefined"
      @keydown="stepped"
      @pointerdown="barPressed"
    >
      <div
        v-for="tab in tabs"
        :key="tab.id"
        class="group flex cursor-default items-center gap-1 overflow-hidden border-r border-muted pr-1 pl-2 text-xs select-none"
        :class="[
          tab.place ? 'absolute' : 'relative max-w-(--tab-most) min-w-(--tab-least) flex-auto',
          tab.id === active ? 'bg-default text-highlighted' : 'text-muted hover:text-default',
          barOf(tab.id),
          tab.id === carried && 'opacity-40',
        ]"
        :style="tab.place ?? shared"
        :data-panel-tab="tab.id"
        role="presentation"
        @auxclick="$event.button === 1 && closesByKey(tab) && closed(tab)"
      >
        <button
          :id="tab.tabId"
          type="button"
          role="tab"
          class="flex min-w-0 flex-1 items-center gap-1 self-stretch rounded-sm text-left outline-primary focus-visible:outline-2 focus-visible:-outline-offset-2"
          :class="tab.id !== active && (symbols ? ICON_DISABLED_LOOK : 'aria-disabled:text-dimmed')"
          :aria-selected="tab.id === active"
          :aria-controls="tab.panelId"
          :tabindex="tab.id === active ? 0 : -1"
          :title="tooltipOf(tab)"
          :aria-label="tab.name ?? (symbols ? symbolName(tab) : undefined)"
          :aria-disabled="tab.refused === undefined ? undefined : 'true'"
          :aria-description="describedAs(tab)"
          :aria-keyshortcuts="closesByKey(tab) ? 'Delete Backspace' : undefined"
          :data-tooltip="tab.always ? 'always' : undefined"
          @pointerdown="emit('press', $event, tab.id)"
          @mousedown="shown($event, tab.id)"
          @click="clicked($event, tab.id)"
          @dblclick="kept(tab)"
          @contextmenu="rightClicked($event, tab.id)"
        >
          <UIcon
            v-if="tab.icon"
            :name="tab.icon.name"
            class="size-3 shrink-0"
            :class="tab.icon.error && 'text-error'"
            :aria-label="tab.icon.label"
            data-slot="tab-mark"
          />
          <USkeleton v-if="tab.loading" class="h-3 min-w-0 flex-1" />
          <UIcon
            v-else-if="symbols"
            :name="tab.symbol!"
            class="mx-auto size-4 shrink-0"
            data-slot="tab-symbol"
          />
          <template v-else>
            <UIcon
              v-if="tab.symbol"
              :name="tab.symbol"
              class="size-4 shrink-0"
              data-slot="tab-symbol"
            />
            <UIcon
              v-if="tab.preview"
              :name="PREVIEW_ICON"
              class="size-3 shrink-0"
              data-slot="preview-mark"
            />
            <span class="min-w-0 flex-1 truncate" :class="nameLook(tab)" data-slot="tab-name">{{
              tab.title
            }}</span>
          </template>
        </button>
        <button
          v-if="tab.closable"
          type="button"
          class="shrink-0 rounded p-0.5 not-aria-disabled:hover:bg-accented"
          :class="[tab.id !== active && closeLook, ICON_DISABLED_LOOK]"
          :title="tab.closeRefused ?? `Closes ${tab.title}`"
          :aria-disabled="tab.closeRefused === undefined ? undefined : 'true'"
          :aria-label="`Close ${tab.title}`"
          aria-hidden="true"
          tabindex="-1"
          @mousedown.prevent
          @click.stop="closeClicked(tab)"
          @dblclick="closeDoubleClicked(tab)"
        >
          <UIcon name="i-lucide-x" class="block size-3" />
        </button>
      </div>
    </div>
    <div
      v-if="overflows"
      ref="more"
      class="relative -ml-px flex shrink-0 items-center border-l border-muted pl-1 text-muted"
      data-slot="tabs-list"
    >
      <PanelTabsList
        :tabs="tabs"
        :active="active"
        :own="ownList"
        :words="list"
        @choose="chosen"
        @ask="askedForList"
      />
    </div>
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
  </section>
</template>
