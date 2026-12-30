<script setup lang="ts">
/**
 * The buttons that zoom the network in and out, the one that fits it on the screen, and the
 * controls that the app adds after them. Over stages, Everything in the step menu fits them all.
 */
import { UButton } from '#components';
import type { ZoomEnd } from './types.ts';

const props = defineProps<{
  /** Whether the buttons that zoom show. */
  zooms: boolean;
  /** Whether the button that fits the network shows. */
  fits: boolean;
  /** What the button that fits the network does, where the app's own fit shows less than all of it. */
  fitSays?: string;
  /** Why the network zooms out no further, where it doesn't. */
  end?: ZoomEnd;
}>();
const emit = defineEmits<{ in: []; out: []; fit: [] }>();

/** Why the network zooms out no further, in words. */
const ENDS: Record<ZoomEnd, string> = {
  whole: 'Every stage shows already.',
  least: 'The titles would be too small to read. Scroll to see the other stages.',
};
</script>

<template>
  <div class="flex gap-1">
    <UButton
      v-if="props.zooms"
      icon="i-lucide-zoom-in"
      aria-label="Zoom in"
      title="Zooms in on the network"
      color="neutral"
      variant="outline"
      @click="emit('in')"
    />
    <UButton
      v-if="props.zooms"
      icon="i-lucide-zoom-out"
      aria-label="Zoom out"
      :title="props.end ? ENDS[props.end] : 'Zooms out of the network'"
      :aria-disabled="props.end ? 'true' : undefined"
      color="neutral"
      variant="outline"
      @click="!props.end && emit('out')"
    />
    <UButton
      v-if="props.fits"
      icon="i-lucide-scan"
      aria-label="Fit the network"
      :title="props.fitSays ?? 'Fits the whole network on screen'"
      color="neutral"
      variant="outline"
      @click="emit('fit')"
    />
    <slot />
  </div>
</template>
