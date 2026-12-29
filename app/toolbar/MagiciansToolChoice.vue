<script setup lang="ts">
/**
 * A choice in a toolbar, as a menu button that shows only its value (`MagiciansToolMenu`). Its name
 * is in its accessible name. Its tooltip has the whole value, then what a choice does. The menu
 * ticks the value. A choice that is `unavailable` stays in the list, says why, and does nothing, so
 * the menu stays open. One with a `swatch` has a dot of that colour before its label. With a
 * `reason` the person can choose none, and the button says why. Every other attribute goes to the
 * button.
 */
import { computed } from 'vue';
import type { MagiciansSelectItem } from '../select/select.ts';
import MagiciansToolMenu from './MagiciansToolMenu.vue';

const {
  items,
  none = '',
  reason = undefined,
  says,
} = defineProps<{
  /** What it chooses, for its accessible name. */
  name: string;
  /** What a choice does. */
  says: string;
  items: readonly MagiciansSelectItem[];
  /** What it shows while no item is chosen. */
  none?: string;
  /** Why the person can choose none now, if they can't. */
  reason?: string | undefined;
}>();
const model = defineModel<string>();

const value = computed(() => items.find((item) => item.value === model.value)?.label ?? none);
const rows = computed(() =>
  items.map((item) => ({
    type: 'checkbox' as const,
    label: item.label,
    title: item.unavailable ?? item.note,
    checked: item.value === model.value,
    swatch: item.swatch,
    ...(item.unavailable === undefined ? {} : { 'aria-disabled': 'true' as const }),
    onSelect: (event: Event) =>
      item.unavailable === undefined ? (model.value = item.value) : event.preventDefault(),
  })),
);
</script>

<template>
  <MagiciansToolMenu
    :items="rows"
    :name="name"
    :reason="reason"
    :says="`${value}\n${says}`"
    :value="value"
  />
</template>
