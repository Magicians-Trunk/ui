<script setup lang="ts">
/**
 * One line that opens what is under it, and closes it again, such as "Show the output". The line has a
 * chevron, which points down while it is open. It starts closed, unless `open` says otherwise, and
 * `v-model:open` follows it. What it holds stays drawn while it is closed. A page with much to draw
 * there draws it only while `open` is on. The `label` slot takes a line that is more than its text.
 */
import { useTemplateRef } from 'vue';
import UIcon from '@nuxt/ui/components/Icon.vue';
import { PANEL_HEADING_LOOK } from '../panel/panel-look.ts';

const { label = undefined, size = 'sm' } = defineProps<{
  /** The line, where it is text alone. */
  label?: string;
  /** What a click does, as its tooltip. */
  says: string;
  /** The text of the line: `xs` is that of a panel's heading. */
  size?: keyof typeof SIZES;
}>();
const open = defineModel<boolean>('open', { default: false });

const SIZES = { xs: PANEL_HEADING_LOOK, sm: 'text-sm text-muted' };
const fold = useTemplateRef('fold');
</script>

<template>
  <details ref="fold" :open="open" @toggle="open = fold!.open">
    <summary :class="['flex items-center gap-1 rounded select-none', SIZES[size]]" :title="says">
      <UIcon
        class="size-4 shrink-0 transition-transform"
        :class="open ? 'rotate-90' : ''"
        name="i-lucide-chevron-right"
      />
      <span class="min-w-0"><slot name="label">{{ label }}</slot></span>
    </summary>
    <slot />
  </details>
</template>
