<script setup lang="ts">
/**
 * A border round an editor group, or round what a window of its own shows. It marks the group that a
 * press on a row of a list would change, while `shown`, and it can stay round a list and its group.
 * It fades in, and out a little slower, or comes and goes at once with Reduce Motion on. It moves
 * nothing, takes no click, and a screen reader does not hear it. It fills what holds it, or the
 * place that a `style` gives it.
 */
import type { LightPattern } from './usePanelLight.ts';

withDefaults(
  defineProps<{
    /** Whether it shows. It stays on the page while it does not, so that it can fade. */
    shown: boolean;
    /** Its colour, as CSS writes one: the primary colour with nothing said. */
    colour?: string;
    pattern?: LightPattern;
    /** How opaque it is, in percent. */
    opacity?: number;
  }>(),
  { colour: 'var(--ui-primary)', pattern: 'solid', opacity: 80 },
);
</script>

<template>
  <div
    aria-hidden="true"
    class="pointer-events-none absolute inset-0 z-10 border-[0.125rem] transition-opacity motion-reduce:transition-none"
    :class="shown ? 'duration-150' : 'duration-300'"
    data-slot="panel-light"
    :data-shown="shown"
    :style="{ borderColor: colour, borderStyle: pattern, opacity: shown ? opacity / 100 : 0 }"
  />
</template>
