<script setup lang="ts">
/**
 * The name of a tree's row, as the button that a click on the row presses: its icon, its title and its
 * marks, which its slot takes. The row itself takes the focus and the keys, and a screen reader hears
 * the row, so the button is in neither. Every attribute and listener that it gets goes to the button.
 */
const { dense = false } = defineProps<{
  /** What a click does, or the whole name where the tree can cut it, as its tooltip. */
  says: string;
  /** Whether it adds no height to its text, for a tree whose rows all have one height. */
  dense?: boolean;
}>();
</script>

<template>
  <button
    type="button"
    aria-hidden="true"
    tabindex="-1"
    class="flex min-w-0 flex-1 items-center gap-1.5 text-start select-none"
    :class="dense ? '' : 'py-1'"
    :title="says"
  >
    <slot />
  </button>
</template>
