<script setup lang="ts">
/**
 * A heading of a box's form, which folds its rows and opens them, with their count. Where the
 * marks show, the count is of the options that carry one, and the tooltip says why each does.
 */
import { UIcon } from '#components';
import { computed, inject } from 'vue';
import { editorContextKey } from './editor-context.ts';
import { markedIn, saysOf } from './settings-form.ts';
import type { NodeSettings } from './types.ts';

const props = defineProps<{ label: string; settings: NodeSettings; names: string[] }>();
const open = defineModel<boolean>('open', { required: true });
const editor = inject(editorContextKey)!;
const marked = computed(() =>
  editor.marked === undefined ? [] : markedIn(props.settings, props.names),
);
const says = computed(() => {
  const does = open.value ? 'Folds these settings' : 'Opens these settings';
  return marked.value.length === 0 ? does : `${does}\n${saysOf(marked.value, Infinity)}`;
});
</script>

<template>
  <section>
    <button
      type="button"
      class="flex w-full items-center gap-1 rounded-sm py-1 text-left font-semibold hover:bg-elevated"
      :aria-expanded="open"
      :title="says"
      data-heading
      @click="open = !open"
    >
      <UIcon
        :name="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
        class="block size-3.5 shrink-0"
      />
      <span class="min-w-0 flex-1 break-words">{{ props.label }}</span>
      <span
        v-if="marked.length > 0"
        class="shrink-0 rounded-full bg-warning/15 px-1.5 font-normal"
        data-count
        >{{ marked.length }} {{ editor.marked }}</span
      >
      <span v-else class="shrink-0 px-1.5 font-normal text-muted" data-count
        >{{ props.names.length
        }}<span class="sr-only">{{
          props.names.length === 1 ? ' setting' : ' settings'
        }}</span></span
      >
    </button>
    <slot v-if="open" />
  </section>
</template>
