<script setup lang="ts">
/**
 * The drag of the reader's panels (`MagiciansReader`), and what the window shows of it. It is a
 * component of its own, so only a window whose panels move loads it.
 */
import type { Layout } from '../windowing/layout.ts';
import type { DropRules } from '../windowing/layout-drag.ts';
import MagiciansPanelDrop from '../windowing/MagiciansPanelDrop.vue';
import { usePanelDrag } from '../windowing/usePanelDrag.ts';
import type { PanelDragOptions } from '../windowing/usePanelDrag.ts';

const { fit, title, groupName, rules } = defineProps<
  Pick<PanelDragOptions, 'fit' | 'title' | 'groupName'> & {
    /** Where a carried panel may land. */
    rules: DropRules;
  }
>();
const layout = defineModel<Layout>({ required: true });
const { picture, press, pressGroup, carriedPanel } = usePanelDrag({
  layout,
  fit,
  title,
  groupName,
  rules: () => rules,
});
defineExpose({ press, pressGroup, carriedPanel });
</script>

<template>
  <MagiciansPanelDrop v-if="picture" :picture="picture" />
</template>
