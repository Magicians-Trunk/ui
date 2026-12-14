<script setup lang="ts">
import { levelTip, levels } from '../utils/levels.ts';
import type { Level } from '../utils/levels.ts';

/** `pageFollows`: the page has presentations of its own, so a level changes how it looks. */
withDefaults(defineProps<{ level: Level; pageFollows?: boolean }>(), { pageFollows: true });
const emit = defineEmits<{ pick: [level: Level] }>();

/** Each level's colour, set in app.config's `ui.colors`. */
const colours: Record<Level, string> = {
  learning: 'bg-learning-500',
  tinkering: 'bg-tinkering-500',
  working: 'bg-working-500',
  professional: 'bg-professional-500',
};
/** The chevron each level sits in: flat on the outside of the first and last. */
function shape(index: number) {
  const point = 'calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%';
  if (index === 0) {
    return `polygon(0 0, ${point}, 0 100%)`;
  }
  if (index === levels.length - 1) {
    return 'polygon(0 0, 100% 0, 100% 100%, 0 100%, 12px 50%)';
  }
  return `polygon(0 0, ${point}, 0 100%, 12px 50%)`;
}
</script>

<template>
  <div class="flex" role="radiogroup" aria-label="How much detail this page shows">
    <button
      v-for="(entry, index) in levels"
      :key="entry.id"
      type="button"
      role="radio"
      :aria-checked="entry.id === level"
      :title="levelTip(entry.id, pageFollows)"
      :style="{ clipPath: shape(index) }"
      class="flex h-7 items-center justify-center pr-5 pl-5 text-[11px] font-bold tracking-wide transition-colors"
      :class="[
        index > 0 && '-ml-2',
        entry.id === level
          ? `${colours[entry.id]} text-white`
          : 'bg-elevated text-muted hover:bg-accented hover:text-default',
      ]"
      @click="emit('pick', entry.id)"
    >
      {{ entry.label.toUpperCase() }}
    </button>
  </div>
</template>
