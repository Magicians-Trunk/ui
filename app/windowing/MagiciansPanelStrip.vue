<script setup lang="ts">
/**
 * The strip a folded editor group or split, or a drawer that is away, leaves on its edge. It stands
 * upright beside parts in a row, with its names turned. Where it has tabs, each tab's name is a
 * button of its own that brings the group back on that tab, as JetBrains' tool window bars do. The
 * rest of the strip is one more button, after them, that brings the group back as it folded, on
 * the tab it last showed. Otherwise the whole strip is one button with one label. Each button says,
 * for a screen reader, what it brings back and whether that shows.
 *
 * A press on the strip selects no text, and nor does the rest of a double-click: its second press
 * lands where the group came back.
 */
import type { StripTab } from './panel-tabs.ts';
import { selectNothingInRun } from './press.ts';
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue';

const props = defineProps<{
  label: string;
  /** What a click does, such as "Brings back Binder". */
  says: string;
  /** Whether it stands upright, with its names turned. */
  upright: boolean;
  /** The tabs of what folded, each a button that brings it back on that tab. */
  tabs?: StripTab[];
  /** The id of what it brings back. */
  controls?: string;
  /** Whether what it brings back shows now, slid over the window. */
  expanded?: boolean;
}>();
const emit = defineEmits<{ restore: []; restoreTab: [tab: string] }>();

/** What the button on the rest of a strip of tabs does. */
const RESTS_SAYS = 'Brings back the group on the tab it last showed';

/** What the button on the rest of a strip of tabs brings back, beside the tabs' own ids. */
const AS_FOLDED = Symbol('as folded');
/**
 * The button whose click acted last: the tab's id, or the rest of the strip. A press that starts
 * outside the strip forgets it, so a later click on the same button acts again.
 */
let lastActed: string | symbol | undefined;
const strip = useTemplateRef<HTMLElement>('strip');

/** Forgets the button that acted last, on a press that starts outside the strip. */
function pressedAway(event: MouseEvent) {
  if (event.composedPath().includes(strip.value!)) {
    return;
  }
  lastActed = undefined;
}
onMounted(() => document.addEventListener('mousedown', pressedAway, true));
onBeforeUnmount(() => document.removeEventListener('mousedown', pressedAway, true));

/**
 * Brings the group back on `tab`, or as it folded with none. A click that the browser counts on
 * from an earlier one does nothing when it is on the button that acted last, with no press outside
 * the strip since. So a double-click brings the group back once, and a quick click on another
 * button still acts. A click from the keyboard has no count, and always acts. A mouse click also
 * keeps the rest of its run from selecting text where it lands.
 */
function restoreFrom(event: MouseEvent, tab?: string) {
  const target = tab ?? AS_FOLDED;
  if (event.detail > 1 && target === lastActed) {
    return;
  }
  lastActed = target;
  if (event.detail > 0) {
    selectNothingInRun(document);
  }
  if (tab === undefined) {
    emit('restore');
  } else {
    emit('restoreTab', tab);
  }
}
const restName = computed(() => `Bring back ${props.label}`);
</script>

<template>
  <div
    v-if="tabs"
    ref="strip"
    role="group"
    :aria-label="label"
    class="flex gap-0.5 overflow-hidden bg-elevated p-0.5"
    :class="upright ? 'flex-col' : 'flex-row'"
    @selectstart.prevent
  >
    <button
      v-for="tab in tabs"
      :key="tab.id"
      type="button"
      class="shrink-0 truncate rounded px-1.5 py-2 text-left text-xs font-semibold text-muted hover:bg-accented hover:text-default"
      :class="upright && '[writing-mode:vertical-rl]'"
      :title="tab.says ?? `Brings back ${tab.title}`"
      :aria-label="tab.name"
      :data-strip-tab="tab.id"
      :aria-controls="controls"
      :aria-expanded="expanded"
      @click="restoreFrom($event, tab.id)"
    >
      {{ tab.title }}
    </button>
    <button
      type="button"
      class="min-h-4 min-w-4 flex-1 rounded hover:bg-accented"
      :title="RESTS_SAYS"
      :aria-label="restName"
      :aria-controls="controls"
      :aria-expanded="expanded"
      @click="restoreFrom($event)"
    />
  </div>
  <button
    v-else
    ref="strip"
    type="button"
    class="overflow-hidden bg-elevated p-2 text-left text-xs font-semibold text-muted hover:text-default"
    :class="upright && '[writing-mode:vertical-rl]'"
    :title="says"
    :aria-controls="controls"
    :aria-expanded="expanded"
    @selectstart.prevent
    @click="restoreFrom($event)"
  >
    {{ label }}
  </button>
</template>
