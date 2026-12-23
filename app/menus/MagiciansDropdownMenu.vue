<script setup lang="ts" generic="T extends DropdownMenuItem[] | DropdownMenuItem[][]">
/**
 * Nuxt UI's dropdown menu, as every Magicians app draws one: a disabled or unavailable item shows
 * only its label, and its reason is only its tooltip and accessible description, never a line under
 * it (`withoutInlineReasons`). An item that opens a submenu has its `title` too, on its label. The
 * menu carries the mark of the tooltip group that it opens from. Every attribute and slot that it gets goes to the menu.
 */
import type { DropdownMenuItem, DropdownMenuSlots } from '@nuxt/ui';
import { computed, getCurrentInstance, useAttrs } from 'vue';
import { withoutInlineReasons } from './menu-items.ts';
import MenuGroupMark from './MenuGroupMark.vue';
import { submenuTitle, titledLabels } from './submenu-titles.ts';
import { UDropdownMenu } from '#components';

const props = defineProps<{ items: T }>();
const slots = defineSlots<DropdownMenuSlots<T>>();
const shown = computed(() => withoutInlineReasons<DropdownMenuItem>(props.items));
type Slot = keyof DropdownMenuSlots<T> & string;
/** The slots that it passes on: each that it gets, and the label of each item with a submenu. */
const passed = () =>
  [...new Set([...Object.keys(slots), ...titledLabels(shown.value)])].filter(
    (name): name is Slot => name !== 'content-top',
  );
const titleIn = (name: string, item: DropdownMenuItem | undefined) =>
  name.endsWith('-label') && item ? submenuTitle(item) : undefined;
const attrs = useAttrs();
/** What an item's label says, by the key that the app names for it, as Nuxt UI reads it. */
const labelOf = (item: DropdownMenuItem) =>
  item[String(attrs.labelKey ?? attrs['label-key'] ?? 'label')];
const here = getCurrentInstance()!;
/** What opens the menu, the first thing that the menu draws. */
const opener = (): Element | null => here.proxy!.$el.nextElementSibling;
</script>

<template>
  <UDropdownMenu :items="shown">
    <template #content-top="scope">
      <MenuGroupMark :opener="opener" />
      <slot name="content-top" v-bind="scope" />
    </template>
    <template v-for="name in passed()" #[name]="scope">
      <span v-if="titleIn(name, scope?.item)" :title="titleIn(name, scope.item)">
        <slot :name="name" v-bind="scope">{{ labelOf(scope.item) }}</slot>
      </span>
      <slot v-else :name="name" v-bind="scope" />
    </template>
  </UDropdownMenu>
</template>
