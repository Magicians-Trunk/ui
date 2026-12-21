<script setup lang="ts">
/** A list of documents, where each row's right-click menu and dropdown menu hold the same items. */
import type { ContextMenuItem } from '@nuxt/ui';
import { shallowRef } from 'vue';
import { UButton } from '#components';
import MagiciansContextMenu from './MagiciansContextMenu.vue';
import MagiciansDropdownMenu from './MagiciansDropdownMenu.vue';

interface Page {
  id: number;
  title: string;
  folder: string;
  open: boolean;
}
const MOVES = 'Moves the document to another folder';
const FOLDERS = ['Drafts', 'Research', 'Archive'];
const pages = shallowRef<Page[]>([
  { id: 1, title: 'The plum tree', folder: 'Drafts', open: true },
  { id: 2, title: 'Soil notes', folder: 'Research', open: false },
  { id: 3, title: 'Last year', folder: 'Archive', open: false },
]);

const change = (id: number, to: Partial<Page>) =>
  (pages.value = pages.value.map((page) => (page.id === id ? { ...page, ...to } : page)));
function duplicate(page: Page) {
  const id = Math.max(...pages.value.map((each) => each.id)) + 1;
  pages.value = [...pages.value, { ...page, id, title: `${page.title} copy`, open: false }];
}

const itemsOf = (page: Page): ContextMenuItem[][] => [
  [
    {
      label: page.open ? 'Close' : 'Open',
      icon: page.open ? 'i-lucide-x' : 'i-lucide-file-text',
      title: page.open ? 'Closes the tab of the document' : 'Opens the document in a tab',
      onSelect: () => change(page.id, { open: !page.open }),
    },
    {
      label: 'Duplicate',
      icon: 'i-lucide-copy',
      title: 'Adds a copy at the end of the list',
      onSelect: () => duplicate(page),
    },
    {
      label: 'Move to',
      icon: 'i-lucide-folder-input',
      // Nuxt UI passes on no title of an item that opens a submenu, so its label has the tooltip.
      slot: 'move',
      children: FOLDERS.filter((folder) => folder !== page.folder).map((folder) => ({
        label: folder,
        title: `Moves the document to ${folder}`,
        onSelect: () => change(page.id, { folder }),
      })),
    },
  ],
  [
    {
      label: 'Delete',
      icon: 'i-lucide-trash-2',
      color: 'error',
      disabled: page.open,
      title: page.open ? 'Close the document before you delete it' : 'Deletes the document',
      onSelect: () => (pages.value = pages.value.filter(({ id }) => id !== page.id)),
    },
  ],
];
</script>

<template>
  <ul class="mx-auto flex max-w-xl flex-col gap-1 p-6" aria-label="Documents">
    <MagiciansContextMenu v-for="page in pages" :key="page.id" :items="itemsOf(page)">
      <template #move-label><span :title="MOVES">Move to</span></template>
      <li class="flex items-center gap-3 rounded border border-default px-3 py-2">
        <span class="min-w-0 flex-1 truncate" :title="page.title">{{ page.title }}</span>
        <span class="text-sm text-muted">{{ page.folder }}{{ page.open ? ', open' : '' }}</span>
        <MagiciansDropdownMenu :items="itemsOf(page)">
          <template #move-label><span :title="MOVES">Move to</span></template>
          <UButton
            :aria-label="`Actions for ${page.title}`"
            color="neutral"
            icon="i-lucide-ellipsis"
            size="xs"
            title="Opens the actions for this document"
            variant="ghost"
          />
        </MagiciansDropdownMenu>
      </li>
    </MagiciansContextMenu>
  </ul>
</template>
