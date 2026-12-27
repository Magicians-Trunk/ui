<script setup lang="ts">
/**
 * An item that an app draws in a box of MagiciansNodeEditor, in its `contents` slot, such as a file.
 * A press on it lights its path over stages, and a second press puts the light out. It fades while
 * the path leaves it out. The app gives its name in the slot.
 */
import { computed } from 'vue';
import { useNodeItems } from './node-items.ts';

const props = defineProps<{
  /** The id of the item, which is unique in its box. */
  item: string;
  /** What a press on the item does, as its tooltip says it. */
  title: string;
}>();
defineSlots<{
  /** What the item shows, such as its name. */
  default?: () => unknown;
}>();
const { isPressed, isOn, light } = useNodeItems();
const pressed = computed(() => isPressed(props.item));
const on = computed(() => isOn(props.item));
</script>

<template>
  <button
    type="button"
    class="block w-full truncate rounded-sm px-1 text-left"
    :class="pressed ? 'bg-primary text-inverted' : 'hover:bg-elevated'"
    :aria-pressed="pressed"
    :title="props.title"
    :data-item="props.item"
    :data-on="on || undefined"
    @click="light(props.item)"
  >
    <slot />
  </button>
</template>
