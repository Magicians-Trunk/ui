<script setup lang="ts">
/**
 * The button at the end of a tab bar whose tabs do not fit, and the list of every tab that it
 * opens. The tab that shows is marked as the current one. A choice asks the bar for a tab. A tab
 * that can't show now stays in the list, in reach of the keys, and its reason is its tooltip. An app
 * with a list of its own gets a press on the button instead, and the page shows no menu.
 */
import type { DropdownMenuItem } from '@nuxt/ui';
import { computed } from 'vue';
import MagiciansDropdownMenu from '../menus/MagiciansDropdownMenu.vue';
import MagiciansToolButton from '../toolbar/MagiciansToolButton.vue';
import type { PanelTab } from './panel-tabs.ts';
import { heardOf, nameLook, PREVIEW_ICON } from './tab-marks.ts';

const props = defineProps<{
  tabs: PanelTab[];
  active: string | null;
  /** Whether the app shows the list itself. */
  own: boolean;
}>();
const emit = defineEmits<{ choose: [panel: string]; ask: [] }>();

const BUTTON = {
  icon: 'i-lucide-ellipsis',
  label: 'Open tabs',
  says: 'Lists every open tab of this group',
};

const items = computed<DropdownMenuItem[]>(() =>
  props.tabs.map((tab) => ({
    label: tab.title,
    icon: tab.icon?.name ?? tab.symbol ?? (tab.preview ? PREVIEW_ICON : undefined),
    active: tab.id === props.active,
    'aria-current': tab.id === props.active ? 'true' : undefined,
    'aria-disabled': tab.refused === undefined ? undefined : 'true',
    title: tab.refused ?? tab.says ?? `Shows ${tab.title}`,
    'aria-description': heardOf(tab, tab.refused ?? (tab.icon && `${tab.icon.label}.`)),
    ui: { itemLabel: nameLook(tab) },
    onSelect: (event: Event) =>
      tab.refused === undefined ? emit('choose', tab.id) : event.preventDefault(),
  })),
);
</script>

<template>
  <MagiciansToolButton v-if="own" v-bind="BUTTON" aria-haspopup="menu" @click="emit('ask')" />
  <MagiciansDropdownMenu v-else :items="items" :content="{ align: 'end' }">
    <MagiciansToolButton v-bind="BUTTON" />
  </MagiciansDropdownMenu>
</template>
