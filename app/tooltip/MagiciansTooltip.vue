<script setup lang="ts">
/**
 * The page's one tooltip. A control says what it does, or why it cannot, in its `title`. This
 * shows that text when the pointer rests on the control or the keyboard reaches it. The page draws
 * it, so it grows with the zoom and the text size, as the system's own tooltip does not. The
 * pointer's tooltip sits where the pointer was as it showed, below the cursor, as the system's help
 * tags do, and leaves the control in sight. The keyboard's sits beside its control, clear of the
 * controls around it, and a menu item's beside the menu. The pointer
 * can cross onto it and rest there, and it stays. It takes nothing from the pointer: a press and a
 * turn of the wheel there reach what is under it, and take it away.
 * Mount one per page. An app with tooltip groups gives them. An area with the
 * `data-tooltip-group` mark then shows its tooltips as its group says. With none, every tooltip
 * shows. An app that replaces its groups as a whole gives a getter of them. The tooltip then reads
 * them as they are as the pointer rests, before the page draws again.
 */
import { shallowRef, toValue, watch } from 'vue';
import type { MaybeRefOrGetter } from 'vue';
import { besideWhat, submenuItem } from './place.ts';
import type { Beside } from './place.ts';
import { useTooltip } from './useTooltip.ts';
import type { TooltipGroups } from './useTooltip.ts';
import MagiciansTooltipBubble from './MagiciansTooltipBubble.vue';

/** `textSize` is the size of the text the tooltip sits beside, as a CSS length. */
const props = withDefaults(
  defineProps<{ textSize?: string; groups?: MaybeRefOrGetter<TooltipGroups> }>(),
  { textSize: '1rem', groups: () => ({}) },
);
const { id, open, target, said, pointer, drawnAt } = useTooltip(() => toValue(props.groups));

/** What the tooltip sits beside as it shows: the pointer, its row of a menu, or its control. */
const beside = shallowRef<Beside>();
const place = () => {
  beside.value = open.value ? besideWhat(target.value!, pointer.value) : undefined;
};
watch([open, target, pointer], (_now, _before, onCleanup) => {
  place();
  if (beside.value?.by === 'list' || beside.value?.by === 'submenu') {
    // A menu that the keyboard opens gives an item the focus before it has its own place.
    const placed = requestAnimationFrame(place);
    onCleanup(() => cancelAnimationFrame(placed));
  }
  const item = open.value ? submenuItem(target.value!) : null;
  if (!item) {
    return;
  }
  // The submenu has its place by the frame after its item says that it is open.
  const submenu = new MutationObserver(() => requestAnimationFrame(place));
  submenu.observe(item, { attributes: true, attributeFilter: ['aria-expanded'] });
  onCleanup(() => submenu.disconnect());
});
</script>

<template>
  <Teleport to="body">
    <MagiciansTooltipBubble
      v-if="beside"
      :id="id"
      :text="said.text"
      :lead="said.lead"
      :rect="beside.rect"
      :by="beside.by"
      :others="beside.others"
      :around="beside.around"
      :text-size="textSize"
      @placed="drawnAt = $event"
    />
  </Teleport>
</template>
