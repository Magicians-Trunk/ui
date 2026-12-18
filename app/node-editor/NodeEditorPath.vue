<script setup lang="ts">
/**
 * The path from the top network down to the one shown: each group above it leads back out. The
 * editor can put focus on the path's end, where nothing else is left to take it.
 */
import { UButton } from '#components';
import type { EditorNode } from './types.ts';

const props = defineProps<{
  /** The name of the top network. */
  rootLabel: string;
  /** The group nodes open, from the top network down. */
  groups: EditorNode[];
}>();
const emit = defineEmits<{
  /** Goes back out to the network `depth` groups down, the top network at 0. */
  back: [depth: number];
}>();
</script>

<template>
  <nav aria-label="Path to this network">
    <ol class="flex items-center gap-1 text-sm">
      <li
        v-for="(crumb, depth) in [{ id: '', label: props.rootLabel }, ...props.groups]"
        :key="crumb.id"
        class="flex items-center gap-1"
      >
        <span v-if="depth > 0" aria-hidden="true" class="text-muted">›</span>
        <span v-if="depth === props.groups.length" aria-current="location" class="font-semibold">{{
          crumb.label
        }}</span>
        <UButton
          v-else
          :label="crumb.label"
          :title="`Goes back out to ${crumb.label}`"
          color="neutral"
          variant="link"
          size="sm"
          @click="emit('back', depth)"
        />
      </li>
    </ol>
  </nav>
</template>
