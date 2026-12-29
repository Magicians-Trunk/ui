<script setup lang="ts">
/**
 * The More button at the end of a one-row bar, and the menu of the controls that the row has no
 * room for (`useToolsFit`). Each item has its control's name, its pressed state, its keys, and its
 * reason while the person can't use it. Every attribute goes to the button.
 */
import type { DropdownMenuItem, DropdownMenuProps } from '@nuxt/ui';
import MagiciansDropdownMenu from '../menus/MagiciansDropdownMenu.vue';
import MagiciansToolButton from './MagiciansToolButton.vue';

defineOptions({ inheritAttrs: false });
defineProps<{ items: DropdownMenuItem[]; content?: DropdownMenuProps['content'] }>();
const open = defineModel<boolean>('open', { default: false });
</script>

<template>
  <MagiciansDropdownMenu v-model:open="open" :content="{ align: 'end', ...content }" :items="items">
    <template #item-label="{ item }">
      <span :aria-disabled="item['aria-disabled']" :title="item.title">{{ item.label }}</span>
    </template>
    <MagiciansToolButton
      v-bind="$attrs"
      icon="i-lucide-ellipsis"
      label="More"
      says="Lists the controls that the bar has no room for"
    />
  </MagiciansDropdownMenu>
</template>
