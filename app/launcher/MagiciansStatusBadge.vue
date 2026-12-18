<script setup lang="ts">
import { stateWord } from './state-words.ts';
import { UBadge } from '#components';
import { computed } from 'vue';

/**
 * A raw state, such as a SERVICE's or a task's, as a badge in the person's words. `label`: what
 * the badge says, when not the state's own words.
 */
const props = defineProps<{ state: string; label?: string }>();
const word = computed(() => stateWord(props.state));
</script>

<template>
  <UBadge :color="word.color" variant="subtle">{{ label ?? word.label }}</UBadge>
</template>
