<script setup lang="ts">
/**
 * The open settings of one row of a list node, with no headings. They leave the page and keep their
 * room as the settings of a box do.
 */
import { computed, toRaw, useTemplateRef } from 'vue';
import NodeEditorRoom from './NodeEditorRoom.vue';
import { useRowsAway } from './rows-away.ts';
import { headingsOf } from './settings-form.ts';
import type { NodeSettings } from './types.ts';

const props = defineProps<{
  node: string;
  row: string;
  /** The label of the row. */
  label: string;
  settings: NodeSettings;
  /** Why the person can't change the settings, where they can't. */
  locked: string | undefined;
  /** The width of the box. */
  width: string | undefined;
}>();
const settings = computed(() => toRaw(props.settings));
const controls = computed(() => headingsOf(settings.value).flatMap((heading) => heading.controls));
const { away, change } = useRowsAway(
  useTemplateRef<HTMLElement>('root'),
  () => props.node,
  () => settings.value,
);
</script>

<template>
  <div ref="root" data-node-settings>
    <NodeEditorRoom
      :away="away"
      :label="props.label"
      :settings="settings"
      :controls="controls"
      :columns="1"
      :locked="props.locked"
      :width="props.width"
      @change="(name, value) => change(name, value, props.row)"
    />
  </div>
</template>
