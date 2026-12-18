<script setup lang="ts" generic="T extends ContextMenuItem[] | ContextMenuItem[][]">
/**
 * Nuxt UI's right-click menu, as every Magicians app draws one: a disabled or unavailable item
 * shows only its label, and its reason is only its tooltip and accessible description, never a line
 * under it (`withoutInlineReasons`). Every attribute and slot that it gets goes to the menu.
 */
import type { ContextMenuItem, ContextMenuSlots } from '@nuxt/ui';
import { computed } from 'vue';
import { withoutInlineReasons } from './menu-items.ts';
import { UContextMenu } from '#components';

const props = defineProps<{ items: T }>();
const slots = defineSlots<ContextMenuSlots<T>>();
/** The slots it gets, each passed on to the menu. */
const given = () =>
  Object.keys(slots).filter((name): name is keyof ContextMenuSlots<T> & string => name in slots);
const shown = computed(() => withoutInlineReasons<ContextMenuItem>(props.items));
</script>

<template>
  <UContextMenu :items="shown">
    <template v-for="name in given()" #[name]="scope">
      <slot :name="name" v-bind="scope" />
    </template>
  </UContextMenu>
</template>
