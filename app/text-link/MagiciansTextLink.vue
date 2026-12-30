<script setup lang="ts">
/**
 * A link in a text whose click does something here, such as the title of a document that it opens. It
 * takes the size of the text around it, and wraps as that text does. Its line marks it, so its colour
 * is not the only sign. A link to a page of the web is Nuxt UI's `ULink`. Every attribute and listener
 * that it gets goes to the button.
 */
defineProps<{
  /** What a click does, as its tooltip. */
  says: string;
}>();
</script>

<template>
  <button
    type="button"
    class="rounded-xs text-start wrap-anywhere text-primary underline outline-primary hover:text-primary/75 focus-visible:outline-2 focus-visible:outline-offset-2"
    :title="says"
  >
    <slot />
  </button>
</template>
