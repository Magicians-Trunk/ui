<script setup lang="ts">
/**
 * A group of panels in a window of free splits (`windowing/split-window.ts`). It is its share of the
 * window where the layout draws it, or the strip it folds to, as the Trunk's frame draws its own
 * (`MagiciansPanelStrip`). Below `PANES_BESIDE` it is a drawer that slides over the document from
 * the strip it leaves on the window's edge nearest it. The drawer keeps the focus in it, and Escape
 * sends it away. A strip in a row stands upright with its name turned. One in a column lies flat
 * with its name as it reads. Its header is on top and its footer, if it has one, along the bottom.
 * Its contents are in one of the two at a time, so nothing in it is on the page twice.
 */
import type { ComponentPublicInstance } from 'vue';
import type { SlideoverProps } from '@nuxt/ui';
import { DRAWER_MARK } from './panel-drawer.ts';
import type { StripTab } from './panel-tabs.ts';
import { paneId } from './split-window.ts';
import type { Side } from './layout.ts';
import { BUSY_LOOK } from '../theme/disabled-look.ts';
import MagiciansPanelStrip from './MagiciansPanelStrip.vue';
import { USlideover } from '#components';
import { computed, ref, useTemplateRef, watch } from 'vue';

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  /** The place, as the layout names it. */
  id: string;
  /** The edge of the window it is nearest, which its drawer slides over a narrow window from. */
  side: Side;
  /** Whether its strip stands upright, with its name turned. */
  upright: boolean;
  /** Where the window draws it, as a style: its place beside a wide window, or its strip. */
  place: Record<string, string>;
  /** Whether it is folded to its strip. */
  collapsed: boolean;
  /** Its name, on its strip and for a screen reader in its drawer, and what its strip does. */
  label: string;
  says: string;
  /** How its parts look, beside the document and slid over it alike. */
  ui: { header: string; body: string; footer?: string };
  /** What its drawer gets besides. */
  menu?: Omit<SlideoverProps, 'side'> & { side?: Side };
  /** Why it waits, if it does: its parts stay inert and busy, and it says why. */
  waiting?: string;
  /** The area that its tooltips belong to, beside the document and slid over it alike. */
  tooltipGroup?: string;
  /** Whether the focus its drawer held goes back to its strip as it slides away. */
  backToStrip?: boolean;
  /**
   * Whether it fills a narrow window rather than slide over it, as the active editor group does.
   * It then has no strip and no drawer.
   */
  fills?: boolean;
  /** Whether its drawer starts under the window's title bar, which is a row high, and leaves it be. */
  underTitleBar?: boolean;
  /** Its tabs, each a button on its strip that brings it back on that tab. */
  tabs?: StripTab[];
}>();
const emit = defineEmits<{ restore: []; restoreTab: [tab: string] }>();
/** Whether it is slid over the window. */
const open = defineModel<boolean>('open', { required: true });

/** Whether its drawer is on the page, which it stays as it slides away. */
const over = ref(open.value && !props.fills);
watch(open, (now) => now && !props.fills && (over.value = true));

/** What holds its parts while it waits, laid out as if it were not there. */
const held = computed(() => {
  const waits = props.waiting !== undefined;
  return { class: ['contents', waits ? BUSY_LOOK : ''], inert: waits, 'aria-busy': waits };
});

/**
 * The most a drawer takes from its edge: always a strip less than the window, which stays beside it
 * to click for it to go. A drawer from the left or the right is no wider than its own width too.
 */
const ACROSS = 'max-w-[min(var(--container-md),calc(100%-var(--windowing-row)))]';
const DOWN = 'max-h-[calc(100%-var(--windowing-row))]';
const DRAWER_LIMIT: Record<Side, string> = { left: ACROSS, right: ACROSS, top: DOWN, bottom: DOWN };
const drawerSide = computed(() => props.menu?.side ?? props.side);
const drawerLimit = computed(() => DRAWER_LIMIT[drawerSide.value]);
/** Where the shade beside its drawer starts, and the drawer, unless it comes up from the bottom. */
const shadeTop = computed(() => (props.underTitleBar ? 'top-(--windowing-row)' : ''));
const drawerTop = computed(() => (drawerSide.value === 'bottom' ? '' : shadeTop.value));
/** Below `PANES_BESIDE` only the strip is beside the document: the rest is in the drawer. */
const NARROW_AWAY = 'max-panes-beside:hidden';
/** What its parts hide by in a narrow window: nothing, where it fills the window. */
const away = computed(() => (props.fills ? undefined : NARROW_AWAY));

/** Whether its strip lies flat, as in a column, rather than upright. */
const flat = computed(() => !props.upright);

const strip = useTemplateRef<ComponentPublicInstance>('strip');
/**
 * As the drawer slides away, the focus it held goes to the strip it came from, if it is to. A place
 * that goes with its drawer open, as it does when its window closes, has no strip left to go to.
 */
function closed(event: Event) {
  if (!props.backToStrip || !strip.value) {
    return;
  }
  event.preventDefault();
  // A strip with tabs is a group of buttons: the focus goes to its first.
  const own: HTMLElement = strip.value.$el;
  (own.querySelector('button') ?? own).focus();
}
</script>

<template>
  <section
    v-bind="$attrs"
    :id="paneId(id)"
    :data-group="id"
    :data-collapsed="collapsed"
    :data-tooltip-group="tooltipGroup"
    :title="waiting"
    class="flex min-h-0 min-w-0 flex-col"
    :data-side="side"
    :style="place"
  >
    <MagiciansPanelStrip
      v-if="!fills"
      ref="strip"
      :class="[!collapsed && 'panes-beside:hidden', flat ? 'h-full w-full truncate' : 'h-full']"
      :label="label"
      :says="says"
      :controls="paneId(id)"
      :expanded="open"
      :upright="upright"
      :tabs="tabs"
      @restore="emit('restore')"
      @restore-tab="(tab) => emit('restoreTab', tab)"
    />
    <!-- What stays on the page however it folds or slides, such as a heading for a screen reader. -->
    <slot name="always" />
    <template v-if="!over">
      <div v-show="!collapsed" data-slot="header" :class="[ui.header, away]">
        <div v-bind="held"><slot name="header" :beside="true" /></div>
      </div>
      <div v-show="!collapsed" data-slot="body" :class="[ui.body, away]">
        <div v-bind="held"><slot /></div>
      </div>
      <div v-if="$slots.footer" v-show="!collapsed" data-slot="footer" :class="[ui.footer, away]">
        <div v-bind="held"><slot name="footer" /></div>
      </div>
    </template>
  </section>
  <USlideover
    v-if="!fills"
    v-model:open="open"
    :side="side"
    :title="label"
    v-bind="menu"
    :ui="{
      content: `panes-beside:hidden ${drawerLimit} ${drawerTop}`,
      overlay: `panes-beside:hidden ${shadeTop}`,
    }"
    :content="{ onCloseAutoFocus: closed, ...DRAWER_MARK }"
    @after:leave="over = false"
  >
    <template #content>
      <div
        data-slot="header"
        :class="ui.header"
        :data-tooltip-group="tooltipGroup"
        :title="waiting"
      >
        <div v-bind="held"><slot name="header" :beside="false" /></div>
      </div>
      <div data-slot="body" :class="ui.body" :data-tooltip-group="tooltipGroup" :title="waiting">
        <div v-bind="held"><slot /></div>
      </div>
      <div
        v-if="$slots.footer"
        data-slot="footer"
        :class="ui.footer"
        :data-tooltip-group="tooltipGroup"
        :title="waiting"
      >
        <div v-bind="held"><slot name="footer" /></div>
      </div>
    </template>
  </USlideover>
</template>
