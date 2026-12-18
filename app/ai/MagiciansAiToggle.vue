<script setup lang="ts">
import { computed } from 'vue';
import type { AiToggleState } from './ai-toggle.ts';
import MagiciansNativeCheckbox from '../native-controls/MagiciansNativeCheckbox.vue';

/**
 * The AI control: a light and an on/off switch beside it, the system's own tick box read out as a
 * switch. The light shows where AI is, and only that: green while it is on, red while it is off,
 * and yellow for anything else. Anything else is on its way on or off, broken, or not known yet.
 * It never changes size and carries no text that changes. The light, the switch and the accessible
 * label say where AI is. `unavailable` is why this person can't flip the switch. It marks the
 * switch `aria-disabled`, so the keyboard still reaches it and its tooltip. It goes in that
 * tooltip, and leaves the light as it is. `note` goes in the tooltip too, and leaves the switch as
 * it is: what a flip does for this person, why Ai@Home is broken, or why the last flip didn't work.
 *
 * It shows from the start, before anyone has agreed to the AI consent, and not at all while the
 * person chose to hide it (`hidden`), even with AI on.
 */
const props = defineProps<{
  state: AiToggleState;
  unavailable?: string;
  note?: string;
  hidden?: boolean;
}>();
const emit = defineEmits<{ 'turn-off': []; 'turn-on': [] }>();

const switchedOn = computed(() => ['on', 'turning-on', 'broken'].includes(props.state));
const flippable = computed(
  () => ['on', 'off', 'broken'].includes(props.state) && props.unavailable === undefined,
);
const settledLight: Partial<Record<AiToggleState, 'green' | 'red'>> = { on: 'green', off: 'red' };
const light = computed(() => settledLight[props.state] ?? 'yellow');
const lightClass = { green: 'bg-green-500', red: 'bg-red-500', yellow: 'bg-yellow-400' };
const says = computed(
  () =>
    ({
      on: 'AI is on',
      off: 'AI is off',
      'turning-off': 'AI is turning off',
      'turning-on': 'AI is turning on',
      broken: 'AI is broken',
      loading: 'Checking whether AI is on',
    })[props.state],
);
const label = computed(() => {
  const why = [props.note, props.unavailable].filter((reason) => reason !== undefined);
  return why.length ? `${says.value}. ${why.join(' ')}` : says.value;
});

// The switch, `aria-disabled` while the person can't flip AI, tells of no flip then.
function flip(on: boolean) {
  if (on) {
    emit('turn-on');
  } else {
    emit('turn-off');
  }
}
</script>

<template>
  <div v-if="hidden !== true" class="inline-flex shrink-0 items-center gap-2">
    <span
      data-ai-light
      :data-light="light"
      role="img"
      :aria-label="says"
      class="flex size-6 shrink-0 items-center justify-center rounded-full"
      :class="lightClass[light]"
    >
      <span aria-hidden="true" class="text-xs leading-none opacity-40">✨</span>
    </span>
    <MagiciansNativeCheckbox
      switch
      :model-value="switchedOn"
      :aria-disabled="flippable ? undefined : 'true'"
      :aria-label="label"
      :title="label"
      @update:model-value="flip"
    />
  </div>
</template>
