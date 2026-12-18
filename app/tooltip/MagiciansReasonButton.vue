<script setup lang="ts">
/**
 * A button whose tooltip says what it does, or why the person cannot use it. With a `reason` it
 * is `aria-disabled` with the reason as its `title`, so it stays in the tab order. The page's one
 * tooltip shows the reason to the pointer, the keyboard and a screen reader alike, and the button
 * emits no click. Without one it is a plain button, with what it `says` it does as its title.
 * Leave `says` out only when the label already says it in full. An icon button has no `label`, so
 * it needs `says`. Every attribute it gets goes to the button.
 */
import { UButton } from '#components';

const props = defineProps<{ label?: string; says?: string; reason?: string; loading?: boolean }>();
const emit = defineEmits<{ click: [event: MouseEvent] }>();
</script>

<template>
  <UButton
    :label="props.label"
    :loading="props.loading"
    :title="props.reason ?? props.says"
    :aria-disabled="props.reason ? 'true' : undefined"
    @click="(event: MouseEvent) => props.reason || emit('click', event)"
  />
</template>
