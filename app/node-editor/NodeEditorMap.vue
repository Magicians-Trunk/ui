<script setup lang="ts">
/** The map of the whole network, over a corner of it. A drag there pans, and a scroll zooms. */
import { MiniMap } from '@vue-flow/minimap';
import type { Dimensions } from '@vue-flow/core';

const props = defineProps<{ size: Dimensions }>();
</script>

<template>
  <MiniMap
    pannable
    zoomable
    aria-label="Map of the whole network"
    :width="props.size.width"
    :height="props.size.height"
    class="border border-default bg-elevated!"
    node-color="var(--ui-bg-accented)"
    mask-color="color-mix(in oklab, var(--ui-bg) 60%, transparent)"
  />
</template>
