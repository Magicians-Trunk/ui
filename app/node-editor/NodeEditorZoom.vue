<script setup lang="ts">
/**
 * The buttons that zoom the network in and out, the one that fits it on the screen, and the
 * controls that the app adds after them. Over stages, Everything in the step menu fits them all.
 */
import { UButton } from '#components';

const props = defineProps<{
  /** Whether the button that fits the network shows. */
  fits: boolean;
}>();
const emit = defineEmits<{ in: []; out: []; fit: [] }>();
</script>

<template>
  <div class="flex gap-1">
    <UButton
      icon="i-lucide-zoom-in"
      aria-label="Zoom in"
      title="Zooms in on the network"
      color="neutral"
      variant="outline"
      @click="emit('in')"
    />
    <UButton
      icon="i-lucide-zoom-out"
      aria-label="Zoom out"
      title="Zooms out of the network"
      color="neutral"
      variant="outline"
      @click="emit('out')"
    />
    <UButton
      v-if="props.fits"
      icon="i-lucide-scan"
      aria-label="Fit the network"
      title="Fits the whole network on screen"
      color="neutral"
      variant="outline"
      @click="emit('fit')"
    />
    <slot />
  </div>
</template>
