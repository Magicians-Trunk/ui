<script setup lang="ts">
/**
 * A dot of a colour, set before the label that names it. A screen reader does not get it, and
 * reads the label instead, so the colour is never the only signal. A one-pixel ring in the border
 * colour keeps a pale colour in sight against the page. `colour`: any CSS colour.
 */
defineProps<{ colour: string }>();
</script>

<template>
  <span
    aria-hidden="true"
    class="block size-3 shrink-0 rounded-full ring-1 ring-default ring-inset"
    data-swatch
    :style="{ background: colour }"
  />
</template>
