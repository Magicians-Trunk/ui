<script setup lang="ts">
import { useScreenLevel } from './useScreenLevel.ts';
import type { LevelsNotOffered } from './levels.ts';
import MagiciansLevelStrip from './MagiciansLevelStrip.vue';
import { USkeleton } from '#components';

/** The screen's level above a dashboard, in a plain browser. The desktop app's frame has its own. */
const { levelsNotOffered = {} } = defineProps<{
  /** The levels that this page does not offer, each with the page's reason. */
  levelsNotOffered?: LevelsNotOffered;
}>();
const { place, level, pageFollows, pick } = useScreenLevel(() => levelsNotOffered);
</script>

<template>
  <header
    v-if="place !== 'app'"
    class="flex h-11 shrink-0 items-center gap-3 overflow-x-auto border-b border-default bg-default px-3"
  >
    <USkeleton v-if="place === 'loading'" class="h-7 w-96 max-w-full" />
    <template v-else>
      <MagiciansLevelStrip
        class="shrink-0"
        :level="level"
        :page-follows="pageFollows"
        :levels-not-offered="levelsNotOffered"
        @pick="pick"
      />
    </template>
  </header>
</template>
