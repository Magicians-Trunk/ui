<script setup lang="ts">
/**
 * A list of made-up documents beside one editor group. A click opens a document as a preview, which
 * the next click replaces. A double click in the list or on the tab keeps it. So does Keep Open in
 * the tab's right-click menu, and its keys, for a person who uses the keyboard. The bar has more
 * tabs than fit, so its "..." button lists them all.
 */
import type { ContextMenuItem } from '@nuxt/ui';
import { computed, ref, toRaw } from 'vue';
import MagiciansContextMenu from '../menus/MagiciansContextMenu.vue';
import { isElement } from './follow-press.ts';
import { keepTab, openPreview } from './layout-preview.ts';
import { activate, createLayout, groupsOf, removePanel } from './layout.ts';
import type { Layout } from './layout.ts';
import MagiciansPanelTabs from './MagiciansPanelTabs.vue';
import type { PanelTab } from './panel-tabs.ts';

const NAMES: Record<string, string> = {
  plan: 'Garden plan',
  soil: 'Soil notes',
  seeds: 'Seeds to buy',
  beds: 'Raised beds',
  water: 'Water',
  tools: 'Tools',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
  plums: 'The plum tree',
  bees: 'Bees',
};
/** The documents that start open. The others are only in the list. */
const OPEN = Object.keys(NAMES).slice(0, -2);

const layout = ref<Layout>(createLayout(OPEN));
const group = computed(() => groupsOf(layout.value.root)[0]!);
const tabs = computed<PanelTab[]>(() =>
  group.value.panels.map((id) => ({
    id,
    title: NAMES[id]!,
    says: `Shows ${NAMES[id]}`,
    closable: true,
    preview: group.value.preview === id,
  })),
);

const change = (to: (now: Layout) => Layout) => (layout.value = to(toRaw(layout.value)));
const open = (id: string) => change((now) => openPreview(now, group.value.id, id));
const keep = (id: string) => change((now) => keepTab(now, id));

/** The tab that the right-click menu is for. */
const pressed = ref('');
function pressedOn(event: MouseEvent) {
  const tab = event
    .composedPath()
    .filter(isElement)
    .find(({ dataset }) => dataset.panelTab);
  pressed.value = tab?.dataset.panelTab ?? '';
}
const menu = computed<ContextMenuItem[]>(() => [
  {
    label: 'Keep Open',
    kbds: ['meta', 'enter'],
    ...(pressed.value !== '' && pressed.value === group.value.preview
      ? { title: 'Keeps the preview as a normal tab' }
      : { disabled: true, title: 'Only a preview tab needs this' }),
    onSelect: () => keep(pressed.value),
  },
]);
/** Keeps the tab that shows, by the keys that the menu names. */
function keyed(event: KeyboardEvent) {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && group.value.active) {
    event.preventDefault();
    keep(group.value.active);
  }
}
</script>

<template>
  <div class="flex gap-4" @keydown="keyed">
    <ul class="shrink-0 text-sm">
      <li v-for="(name, id) in NAMES" :key="id">
        <button
          type="button"
          class="w-full rounded px-2 py-1 text-left hover:bg-elevated"
          :class="id === group.active && 'bg-elevated text-highlighted'"
          title="Opens the document as a preview, and a double click keeps it open"
          @click="open(id)"
          @dblclick="keep(id)"
        >
          {{ name }}
        </button>
      </li>
    </ul>
    <section class="w-96 border border-default" aria-label="Editor">
      <MagiciansContextMenu :items="menu">
        <div @contextmenu.capture="pressedOn">
          <MagiciansPanelTabs
            label="Editor"
            :tabs="tabs"
            :active="group.active"
            :focused="group.active ?? undefined"
            @activate="(id) => change((now) => activate(now, id))"
            @keep="keep"
            @close="(id) => change((now) => removePanel(now, id))"
          />
        </div>
      </MagiciansContextMenu>
      <p class="p-3 text-sm">
        {{ group.active ? `Made-up contents of ${NAMES[group.active]}.` : 'No document is open.' }}
      </p>
    </section>
  </div>
</template>
