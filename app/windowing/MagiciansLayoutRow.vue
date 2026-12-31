<script setup lang="ts">
/**
 * The row of an app's built-in layouts in the window's title bar, each a toggle with its icon and its
 * name. The one in use is on, and a press of it does nothing. Where the bar has no room for every
 * name, each shows its icon alone, and its name stays its accessible name. A layout with a `reason`
 * is `aria-disabled`, and its tooltip says why. The app changes `used` when it hears a choice.
 */
import { computed, useTemplateRef } from 'vue';
import MagiciansToolToggle from '../toolbar/MagiciansToolToggle.vue';
import type { RowLayout } from './layout-row.ts';
import { useNamesFit } from './useNamesFit.ts';

const props = defineProps<{
  /** The layouts, in order. */
  layouts: readonly RowLayout[];
  /** The one that the window has now, by its id. */
  used: string;
  /** The row's accessible name. */
  label: string;
}>();
const emit = defineEmits<{ choose: [id: string] }>();

const row = useTemplateRef<HTMLElement>('row');
const namesFit = useNamesFit(
  row,
  () => props.layouts.map(({ id, icon, label }) => ({ id, title: label, symbol: icon })),
  () => props.used,
);
const each = computed(() =>
  props.layouts.map((layout) => ({ ...layout, on: layout.id === props.used })),
);
</script>

<template>
  <div ref="row" class="flex min-w-0 flex-1 items-center gap-1" role="group" :aria-label="label">
    <MagiciansToolToggle
      v-for="{ id, icon, label: name, says, on, reason } in each"
      :key="id"
      :data-panel-tab="id"
      :icon="icon"
      :label="name"
      :named="namesFit"
      :on="on"
      :reason="reason"
      :says="says"
      @click="!on && emit('choose', id)"
    />
  </div>
</template>
