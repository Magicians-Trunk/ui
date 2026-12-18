<script setup lang="ts">
import { useScreenLevel } from './useScreenLevel.ts';
import MagiciansLevelStrip from './MagiciansLevelStrip.vue';
import { USkeleton } from '#components';

/** The screen's level above a dashboard, in a plain browser. The desktop app's frame has its own. */
const { place, level, pageFollows, pick } = useScreenLevel();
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
        @pick="pick"
      />
    </template>
  </header>
</template>
