<script setup lang="ts">
/**
 * A colour, as the system's colour well: a small box of the colour, which opens the system's colour
 * picker. It tells of a colour once the person settles on it. With no colour it shows grey, which no
 * colour well can hold. With a `reason` it is `aria-disabled`: it still shows its colour, its picker
 * stays shut, and the reason is its tooltip and its description. Every attribute it gets goes to the
 * field.
 */
import { UInput } from '#components';
import { WELL_GREY, WELL_LOOK } from './well-look.ts';

const { colour = undefined, reason = undefined } = defineProps<{
  /** Its accessible name. */
  label: string;
  /** The colour, as `#rrggbb`. */
  colour?: string | undefined;
  /** What a choice does, as its tooltip. */
  says: string;
  /** Why the person can't change the colour now, if they can't. */
  reason?: string | undefined;
}>();
const emit = defineEmits<{ change: [colour: string] }>();

/** A colour counts once the person settles on it. */
const SETTLED = { lazy: true };

/** Keeps the picker shut while the colour can't change: a colour well takes no `readonly`. */
function pressed(event: MouseEvent) {
  if (reason !== undefined) {
    event.preventDefault();
  }
}
/** A colour, unless it can't change now: a key opens the picker in some browsers. */
function settled(chosen: string) {
  if (reason === undefined) {
    emit('change', chosen);
  }
}
</script>

<template>
  <UInput
    :aria-description="reason"
    :aria-disabled="reason === undefined ? undefined : 'true'"
    :aria-label="label"
    :model-modifiers="SETTLED"
    :model-value="colour"
    :title="reason ?? says"
    type="color"
    :ui="{ base: colour === undefined ? `${WELL_LOOK} ${WELL_GREY}` : WELL_LOOK }"
    variant="none"
    @click="pressed"
    @update:model-value="settled(String($event))"
  />
</template>
