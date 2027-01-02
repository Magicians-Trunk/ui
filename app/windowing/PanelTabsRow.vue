<script setup lang="ts">
/**
 * One row of tabs of a tab bar (`MagiciansPanelTabs`), which is a list of tabs of its own (APG
 * Tabs), and the button that lists every tab of the bar while the row's tabs do not fit. The arrow
 * keys, Home and End go from tab to tab in the row, and Shift with an arrow moves one along the bar.
 * Pinned tabs stand first. In a row with others too, they stay in sight as the others scroll under
 * them, while the row has room for them and one more tab. Each has a pin in place of its close
 * button, which unpins it. Delete and a middle click leave it open. The focus ring goes around the
 * whole cell of a tab, so it is as wide beside a symbol as beside a name. Where the app lets several
 * tabs be chosen, a click with Command or Shift, or Return with either on the tab with the focus,
 * chooses them (`chosen-tabs.ts`). Command with an arrow then moves the focus alone.
 */
import UIcon from '@nuxt/ui/components/Icon.vue';
import USkeleton from '@nuxt/ui/components/Skeleton.vue';
import { computed, useTemplateRef } from 'vue';
import { howChosen } from './chosen-tabs.ts';
import type { HowChosen } from './chosen-tabs.ts';
import { CARRYING } from './follow-press.ts';
import { leastTabOf, pinnedWidth } from './panel-tabs.ts';
import type { PanelTab, PinnedSize, TabSide, TabsListWords } from './panel-tabs.ts';
import PanelTabsList from './PanelTabsList.vue';
import { metrics } from './sizes.ts';
import { tabCell } from './tab-cell.ts';
import {
  ACTIVE_BAR,
  heardOf,
  letterOf,
  MUTED_BAR,
  nameLook,
  PIN_ICON,
  PREVIEW_ICON,
} from './tab-marks.ts';
import { saysOnlyName } from '../tooltip/tooltip-words.ts';
import { useNamesFit } from './useNamesFit.ts';
import { useScrolledPress } from './useScrolledPress.ts';
import { useTabsOverflow } from './useTabsOverflow.ts';
import { ICON_DISABLED_LOOK } from '../theme/disabled-look.ts';

const props = defineProps<{
  /** The tabs of the row. */
  tabs: PanelTab[];
  /** Every tab of the bar, which the list of tabs holds, and among which a tab moves. */
  all: PanelTab[];
  active: string | null;
  label: string;
  focused: string | undefined;
  marked: string | undefined;
  muted: string | undefined;
  /** The tabs that a drag carries. */
  carried: readonly string[];
  /** The tabs chosen together, if any. With nothing said, the bar shows one tab at a time alone. */
  chosen: readonly string[] | undefined;
  showOnPress: boolean;
  tabMenus: boolean;
  ownList: boolean;
  list: TabsListWords;
  movable: boolean;
  /** How wide the pinned tabs are. */
  pinnedSize: PinnedSize;
  /** Whether the bar has a button after its last tab, so the row is only as wide as its tabs. */
  fitted: boolean;
}>();
const emit = defineEmits<{
  activate: [panel: string];
  /** A click or a key that chooses several tabs, or one of them alone. */
  select: [panel: string, how: HowChosen];
  press: [event: PointerEvent, panel: string];
  pressBar: [event: PointerEvent];
  close: [panel: string];
  keep: [panel: string];
  unpin: [panel: string];
  menu: [panel: string, at?: { x: number; y: number }];
  list: [at: { x: number; y: number }];
  move: [panel: string, target: string, side: TabSide];
  /** The person chose a tab in the list, which can be in the bar's other row. */
  choose: [panel: string];
}>();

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

/** How a click or a key chooses, in a bar that has several tabs chosen at a time. */
const howIn = (event: MouseEvent | KeyboardEvent) =>
  props.chosen === undefined ? 'only' : howChosen(event);
const isChosen = (panel: string) => props.chosen?.includes(panel) === true;
const select = (panel: string, how: HowChosen) => showable(panel) && emit('select', panel, how);

function shown(event: MouseEvent, panel: string) {
  if (props.showOnPress && event.button === 0 && howIn(event) === 'only') {
    activate(panel);
  }
}
/**
 * A click from the keyboard, Return or Space, shows the tab. The pointer's click is its press, and
 * its release chooses, so that a press on a chosen tab can carry them all.
 */
function clicked(event: MouseEvent, panel: string) {
  if (event.detail === 0) {
    // It ends the choice of several, as a plain click on a chosen tab does.
    if (isChosen(panel)) {
      select(panel, 'only');
    } else {
      activate(panel);
    }
    return;
  }
  const how = howIn(event);
  // The click that ends a drag chooses nothing.
  const carries = strip.value!.ownerDocument.documentElement.dataset[CARRYING] !== undefined;
  if (!carries && (how !== 'only' || isChosen(panel))) {
    select(panel, how);
  }
}

/** With a button after the last tab, the row is only as wide as its tabs, and the bar's rest is empty. */
const listWidth = computed(() => `${props.tabs.length * metrics.maxTab}rem`);

const strip = useTemplateRef<HTMLElement>('strip');
const more = useTemplateRef<HTMLElement>('more');
const { scrolled, isUnder } = useScrolledPress(strip);
const { overflows, sticks, scrollTo } = useTabsOverflow({
  strip,
  button: more,
  tabs: () => props.tabs,
  active: () => props.active,
  scrolled,
});
defineExpose({
  /** Scrolls the row as little as it takes to show the whole of a tab, by its panel. */
  scrollTo,
});
/** Asks for the app's own list of tabs, under the button. */
function askedForList() {
  const { left, bottom } = more.value!.querySelector('button')!.getBoundingClientRect();
  emit('list', { x: left, y: bottom });
}

/**
 * The row's tabs in the order they stand, in parts: the pinned ones, which stay in sight beside
 * others, and the rest. A row of one kind alone is one part.
 */
const parts = computed(() => {
  const pinned = props.tabs.filter((tab) => tab.pinned);
  const others = props.tabs.filter((tab) => !tab.pinned);
  return pinned.length > 0 && others.length > 0
    ? [
        { id: 'pinned', tabs: pinned },
        { id: 'others', tabs: others },
      ]
    : [{ id: 'others', tabs: props.tabs }];
});
/** The width of a pinned tab that has one of its own, in rem. */
const ownWidth = computed(() => pinnedWidth(props.pinnedSize));
/** The pinned tabs share the row's room with the others, as many as they are. */
const pinnedRoom = computed(() => {
  const pins = parts.value[0]!.tabs;
  const count = pins.length;
  return ownWidth.value === undefined
    ? {
        flex: `${count} ${count} auto`,
        minWidth: `${pins.reduce((sum, tab) => sum + leastTabOf([tab]), 0)}rem`,
        maxWidth: `${count * metrics.maxTab}rem`,
      }
    : { flex: 'none' };
});
/**
 * The widths of a tab, when the frame leaves them to the strip. It is as wide as its name needs,
 * between its least width (`leastTabOf`) and the layout's `maxTab`, and the tabs share the room left
 * over. A pinned tab of a size of its own keeps that size.
 */
const widthsOf = (tab: PanelTab) => ({
  '--tab-least': `${leastTabOf([tab])}rem`,
  '--tab-most': `${metrics.maxTab}rem`,
  ...(tab.pinned &&
    ownWidth.value !== undefined && {
      flex: 'none',
      width: `${ownWidth.value}rem`,
      minWidth: '0',
    }),
});
/** Whether a tab shows its symbol or its first letter alone, for the size of the pinned tabs. */
const isCompact = (tab: PanelTab) => tab.pinned === true && props.pinnedSize === 'compact';

const namesFit = useNamesFit(
  strip,
  () => props.tabs,
  () => props.active,
  () => props.pinnedSize,
);
/** Whether a tab shows its symbol alone, for want of room for the names. */
const isSymbol = (tab: PanelTab) => !namesFit.value && tab.symbol !== undefined;
/**
 * The close button of a tab that is not the chosen one, which shows under the pointer. Beside names it
 * lies over the end of the tab's own, so it takes no room and nothing moves as it shows. Beside
 * symbols it keeps its room, so it never covers one.
 */
const closeLook = (tab: PanelTab) => [
  'opacity-0 group-hover:opacity-100',
  !isSymbol(tab) && 'pointer-events-none absolute right-1 bg-muted group-hover:pointer-events-auto',
];
/** A tab's name where its symbol stands for it, which also says that it is a preview. */
const symbolName = (tab: PanelTab) => (tab.preview ? `${tab.title} (preview)` : tab.title);
/**
 * A tab's tooltip: why it waits, or what it does. With its symbol alone, its name comes first, unless
 * what it does is only to show that name.
 */
function tooltipOf(tab: PanelTab) {
  if (tab.refused !== undefined) {
    return tab.refused;
  }
  if (!isSymbol(tab) && !isCompact(tab)) {
    return tab.says ?? tab.title;
  }
  if (tab.says === undefined || saysOnlyName(tab.says, tab.title)) {
    return tab.preview ? symbolName(tab) : (tab.says ?? tab.title);
  }
  return `${symbolName(tab)}. ${tab.says}`;
}

/** Moves a tab a step along the bar, past the one beside it. */
function shift(panel: string, step: -1 | 1) {
  const beside = props.all[props.all.findIndex(({ id }) => id === panel) + step];
  if (beside) {
    emit('move', panel, beside.id, step < 0 ? 'before' : 'after');
  }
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
  if (
    tab.closable &&
    !tab.pinned &&
    ['Delete', 'Backspace'].includes(event.key) &&
    !event.shiftKey
  ) {
    event.preventDefault();
    if (tab.refused === undefined) {
      closed(tab);
    }
    return true;
  }
  const how = howIn(event);
  if (event.key === 'Enter' && how !== 'only') {
    event.preventDefault();
    select(tab.id, how);
    return true;
  }
  const step = SHIFTS[event.key];
  if (!props.movable || !event.shiftKey || step === undefined) {
    return false;
  }
  event.preventDefault();
  shift(tab.id, step);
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
  if (howIn(event) !== 'toggle') {
    activate(props.tabs[next]!.id);
  }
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

/** Whether Delete closes a tab now: one that closes, is not pinned, does not wait, and nothing keeps open. */
const closesByKey = (tab: PanelTab) =>
  tab.closable === true &&
  !tab.pinned &&
  tab.refused === undefined &&
  tab.closeRefused === undefined;
/**
 * What a screen reader hears of a tab besides its name: what kind of tab it is, then why it waits,
 * or that Delete closes it. A symbol's own name says that its tab is a preview.
 */
const describedAs = (tab: PanelTab) =>
  heardOf(
    isSymbol(tab) ? { ...tab, preview: false } : tab,
    tab.refused ?? (closesByKey(tab) ? 'Delete closes it.' : undefined),
    isChosen(tab.id) ? props.chosen!.length : 0,
  );

/** The tab that Tab goes to: the one that shows, or in a row without it, the first. */
const stop = computed(() =>
  props.tabs.some(({ id }) => id === props.active) ? props.active : props.tabs[0]?.id,
);
</script>

<template>
  <div class="flex h-(--windowing-row)" data-slot="tab-row">
    <!-- The bar draws the line under it inside itself, so the chosen tab's own fill covers it. A
      scrollbar would cover half of the tabs, so the bar has none, and the list reaches every tab. -->
    <div
      ref="strip"
      role="tablist"
      :aria-label="label"
      :aria-multiselectable="chosen ? 'true' : undefined"
      class="relative flex min-w-0 self-stretch overflow-x-auto overflow-y-hidden [scrollbar-width:none]"
      :class="!fitted && 'flex-1'"
      :style="fitted ? { flex: `0 1 ${listWidth}` } : undefined"
      @keydown="stepped"
      @pointerdown="barPressed"
    >
      <div
        v-for="part in parts"
        :key="part.id"
        role="presentation"
        :class="
          part.id === 'pinned'
            ? ['z-1 flex self-stretch', sticks ? 'sticky left-0' : 'relative']
            : 'contents'
        "
        :style="part.id === 'pinned' ? pinnedRoom : undefined"
        :data-slot="part.id === 'pinned' ? 'pinned-tabs' : undefined"
      >
        <div
          v-for="tab in part.tabs"
          :key="tab.id"
          class="group flex cursor-default items-center overflow-hidden border-r border-muted pr-1 text-xs outline-primary select-none has-[[role=tab]:focus-visible]:outline-2 has-[[role=tab]:focus-visible]:-outline-offset-2"
          :class="[
            isSymbol(tab) ? 'gap-0.5 pl-1' : 'gap-1 pl-2',
            tab.place ? 'absolute' : 'relative max-w-(--tab-most) min-w-(--tab-least) flex-auto',
            tab.id === active ? 'bg-default text-highlighted' : 'text-muted hover:text-default',
            tab.id !== active && part.id === 'pinned' && 'border-b border-b-(--ui-border) bg-muted',
            isCompact(tab) && 'px-0!',
            barOf(tab.id),
            tab.id !== active && isChosen(tab.id) && 'bg-accented! text-default',
            carried.includes(tab.id) && 'opacity-40',
          ]"
          :style="tab.place ?? widthsOf(tab)"
          :data-pinned="tab.pinned || undefined"
          :data-panel-tab="tab.id"
          role="presentation"
          @auxclick="$event.button === 1 && closesByKey(tab) && closed(tab)"
        >
          <button
            :id="tab.tabId"
            type="button"
            role="tab"
            class="flex min-w-0 flex-1 items-center gap-1 self-stretch text-left outline-none"
            :class="
              tab.id !== active &&
              (isSymbol(tab) ? ICON_DISABLED_LOOK : 'aria-disabled:text-dimmed')
            "
            :aria-selected="tab.id === active || isChosen(tab.id)"
            :aria-controls="tab.panelId"
            :tabindex="tab.id === stop ? 0 : -1"
            :title="tooltipOf(tab)"
            :aria-label="
              tab.name ?? (isSymbol(tab) || isCompact(tab) ? symbolName(tab) : undefined)
            "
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
              v-else-if="isSymbol(tab)"
              :name="tab.symbol!"
              class="mx-auto size-4 shrink-0"
              data-slot="tab-symbol"
            />
            <template v-else-if="isCompact(tab)">
              <UIcon
                v-if="tab.symbol"
                :name="tab.symbol"
                class="mx-auto size-4 shrink-0"
                data-slot="tab-symbol"
              />
              <span v-else class="flex-1 text-center" data-slot="tab-letter">{{
                letterOf(tab.title)
              }}</span>
            </template>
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
            v-if="tab.pinned && !isCompact(tab)"
            type="button"
            class="shrink-0 rounded p-0.5 hover:bg-accented"
            :title="`Unpins ${tab.title}`"
            :aria-label="`Unpin ${tab.title}`"
            aria-hidden="true"
            tabindex="-1"
            @mousedown.prevent
            @click.stop="!isUnder() && emit('unpin', tab.id)"
          >
            <UIcon :name="PIN_ICON" class="block size-3" />
          </button>
          <button
            v-else-if="tab.closable && !tab.pinned"
            type="button"
            class="shrink-0 rounded p-0.5 not-aria-disabled:hover:bg-accented"
            :class="[tab.id !== active && closeLook(tab), ICON_DISABLED_LOOK]"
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
    </div>
    <div
      v-if="overflows"
      ref="more"
      class="relative -ml-px flex shrink-0 items-center border-l border-muted pl-1 text-muted"
      data-slot="tabs-list"
    >
      <PanelTabsList
        :tabs="all"
        :active="active"
        :own="ownList"
        :words="list"
        @choose="emit('choose', $event)"
        @ask="askedForList"
      />
    </div>
    <slot :overflows="overflows" />
  </div>
</template>
