<script setup lang="ts">
/**
 * The one tooltip's look: `text` beside what it sits `by` at `rect`, where `placeTooltip` says it
 * fits in `room` (the page's own size unless the caller gives one). For the pointer it sits at the
 * cursor's box. For an item in a list it sits beside the list first, else beside the control, clear
 * of the `others` where it can. It
 * only draws, in the tooltip's layer over every menu, modal and toast. What shows it, and when,
 * belongs to the page. It says where it went, for a view that sizes itself to the tooltip.
 * Its box has the shared theme's tooltip frame, and its text wraps to the width of its room. It
 * takes nothing from the pointer, so a press on it reaches the control under it.
 * A `lead` shows before the text, and assistive technology does not get it. So a control that the
 * tooltip describes has its text alone as its description.
 */
import { computed, onMounted, shallowRef, useTemplateRef, watch } from 'vue';
import { TOOLTIP_FRAME, TOOLTIP_TEXT } from './frame.ts';
import { placeTooltip, TOOLTIP_GAP_REM, tooltipGap } from './place.ts';
import type { Side } from './place.ts';
import type { TooltipBy } from './tooltip-by.ts';
import { LAYERS } from '../theme/layers.ts';
import { remIn } from '../theme/rem.ts';
import type { Rect } from '../windowing/layout.ts';

/** `textSize` is the size of the text the tooltip sits beside, as a CSS length. */
const props = withDefaults(
  defineProps<{
    text: string;
    lead?: string;
    rect: Rect;
    room?: { w: number; h: number };
    id?: string;
    textSize?: string;
    by: TooltipBy;
    others?: Rect[];
    around?: Rect;
  }>(),
  { textSize: '1rem' },
);
const emit = defineEmits<{ placed: [box: Rect] }>();

const drawn = useTemplateRef<HTMLElement>('drawn');
const box = shallowRef<Rect>();

/** Measures the tooltip as its text sets it, then puts it where it sits, before it paints. */
function place() {
  const tooltip = drawn.value!;
  const { width, height } = tooltip.getBoundingClientRect();
  const gap = tooltipGap(remIn(tooltip.ownerDocument));
  const size = { w: width, h: height };
  box.value = placeTooltip(props.rect, size, roomOf(), props.by, gap, props.others, props.around);
  emit('placed', box.value);
}
onMounted(place);
watch(() => [props.text, props.rect, props.room, props.by, props.around], place, { flush: 'post' });

/** The side of what it sits beside that the tooltip went to. */
const side = computed((): Side | undefined => {
  const at = box.value;
  if (!at) {
    return undefined;
  }
  const { rect } = props;
  if (at.y >= rect.y + rect.h) {
    return 'bottom';
  }
  if (at.y + at.h <= rect.y) {
    return 'top';
  }
  return at.x >= rect.x + rect.w ? 'right' : 'left';
});

/** Where the tooltip may go: the room the caller gives, else the page. */
const roomOf = () => props.room ?? { w: window.innerWidth, h: window.innerHeight };

/**
 * The tooltip's text is a little smaller than the text it sits beside, as in menus. It wraps at
 * 24 of its letters' widths, or sooner where its room is narrower, as in a small window at a high
 * zoom.
 */
const look = computed(() => ({
  fontSize: `calc(${props.textSize} * 0.8125)`,
  maxWidth: `min(24em, calc(${roomOf().w}px - 2 * var(--tooltip-gap)))`,
  '--tooltip-gap': `${TOOLTIP_GAP_REM}rem`,
}));
const where = computed(() => ({
  zIndex: LAYERS.tooltip,
  ...(box.value
    ? { left: `${box.value.x}px`, top: `${box.value.y}px` }
    : { left: '0px', top: '0px', visibility: 'hidden' as const }),
}));
</script>

<template>
  <!-- The text sets its size, and the pointer goes to what is under it. -->
  <div
    ref="drawn"
    class="pointer-events-none fixed w-max select-none"
    :class="TOOLTIP_FRAME"
    :data-side="side"
    :style="where"
  >
    <span
      :id="id"
      class="block whitespace-pre-line"
      :class="TOOLTIP_TEXT"
      data-testid="tooltip"
      :style="look"
      ><span v-if="lead" aria-hidden="true">{{ lead }}</span>{{ text }}</span
    >
  </div>
</template>
