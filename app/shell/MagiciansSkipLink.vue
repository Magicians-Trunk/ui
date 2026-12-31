<script setup lang="ts">
/**
 * A link that skips past the page's chrome. It is the first stop for Tab, and is out of sight
 * until it has the focus. Then it shows at the top of the page with the tooltip's look, past the
 * window's own buttons where macOS draws them there. When the
 * person activates it, it calls `target`, which moves the focus where the link says. It calls a
 * function because a place such as an editor's text is more than an element with an id.
 */
const props = defineProps<{ label: string; target: () => void }>();
</script>

<template>
  <a
    href="#"
    data-skip-link
    class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-[calc(var(--window-lights)+0.5rem)] focus:z-50 focus:rounded-[0.3em] focus:bg-default focus:px-[0.75em] focus:py-[0.3em] focus:text-highlighted focus:shadow-sm focus:ring focus:ring-default focus-visible:ring-2 focus-visible:ring-primary"
    @click.prevent="props.target()"
    >{{ props.label }}</a
  >
</template>
