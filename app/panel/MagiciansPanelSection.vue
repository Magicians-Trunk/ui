<script setup lang="ts">
/**
 * One group of a panel's controls or rows, in a MagiciansPanelBody. A thin line sets it apart from
 * the group before it.
 */
import { useId } from 'vue';
import { PANEL_HEADING_LOOK } from './panel-look.ts';

defineProps<{
  /** What the group's controls or rows are, over two or more of them. */
  heading?: string | undefined;
  /** Whether the group holds one row alone. Its heading then names it to a screen reader only. */
  single?: boolean;
}>();
const id = useId();
</script>

<template>
  <section
    :aria-labelledby="heading ? id : undefined"
    class="panel-section flex flex-col gap-2 border-default [.panel-section~&]:border-t [.panel-section~&]:pt-2"
  >
    <div
      v-if="heading || $slots.actions"
      :class="single ? 'contents' : 'flex flex-wrap items-center gap-1'"
    >
      <h3
        v-if="heading"
        :id="id"
        :class="single ? 'sr-only' : ['min-w-0 flex-auto', PANEL_HEADING_LOOK]"
      >
        {{ heading }}
      </h3>
      <slot name="actions" />
    </div>
    <slot />
  </section>
</template>
