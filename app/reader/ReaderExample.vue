<script setup lang="ts">
/** A guide whose Pages panel is a tree. The headings of the page that shows are beside it. */
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue';
import MagiciansTree from '../tree/MagiciansTree.vue';
import MagiciansTreeFold from '../tree/MagiciansTreeFold.vue';
import { flatRows, rowsOf } from '../tree/rows.ts';
import type { Row } from '../tree/rows.ts';
import { useTreeFolds } from '../tree/useTreeFolds.ts';
import { useTreeKeys } from '../tree/useTreeKeys.ts';
import MagiciansReader from './MagiciansReader.vue';

interface Page {
  id: string;
  title: string;
  sections: { id: string; title: string; text: string }[];
  children: Page[];
}
const page = (
  id: string,
  title: string,
  sections: Record<string, string>,
  children: Page[] = [],
): Page => ({
  id,
  title,
  sections: Object.entries(sections).map(([name, text], at) => ({
    id: `${id}-${at + 1}`,
    title: name,
    text,
  })),
  children,
});
const GUIDE = [
  page('start', 'Start a garden', {
    'Choose a place': 'Most vegetables need six hours of sun each day.',
    'Test the soil': 'Wet a handful of soil, and press it. Good soil holds, then crumbles.',
  }),
  page('grow', 'Grow', { 'What to grow first': 'Beans and lettuce forgive most mistakes.' }, [
    page('trees', 'Fruit trees', {
      'Plant a tree': 'Plant a young tree in autumn, while the soil is still warm.',
      'Prune a tree': 'Prune a plum tree in summer, so its cuts heal before the winter.',
    }),
    page('beans', 'Beans', { 'Sow beans': 'Sow beans once the nights stay above 10 degrees.' }),
  ]),
];

const PAGES_PANEL = {
  label: 'Pages',
  shows: 'Shows the list of pages',
  says: 'Brings back Pages',
  said: 'the list of pages',
};
const CONTENTS_PANEL = {
  label: 'On this page',
  shows: 'Shows the headings of the page',
  says: 'Brings back On this page',
  said: 'the headings',
};

const nameOf = ({ title }: Page) => title;
const says = ({ title }: Page) => `Opens ${title}`;
const { open, toggle, foldAll } = useTreeFolds('reader-example', { openDepth: 1 });
const roots = computed(() => rowsOf(GUIDE, open));
const rows = computed(() => flatRows(roots.value));

const chosen = shallowRef(GUIDE[0]!);
/** The row that the tree's keys are on, where Tab stops. */
const focused = shallowRef(GUIDE[0]!.id);
const tabStop = computed(() =>
  rows.value.some(({ item }) => item.id === focused.value) ? focused.value : GUIDE[0]!.id,
);
const tree = useTemplateRef<HTMLElement>('tree');

function choose(item: Page) {
  chosen.value = item;
  focused.value = item.id;
}
async function moveTo(row: Row<Page> | undefined) {
  if (row) {
    focused.value = row.item.id;
    await nextTick();
    tree.value!.querySelector<HTMLElement>('[role=treeitem][tabindex="0"]')!.focus();
  }
}
const { pressed } = useTreeKeys<Page>({
  rows,
  nameOf,
  open,
  toggle,
  foldAll,
  moveTo,
  chose: ({ item }) => choose(item),
});
</script>

<template>
  <MagiciansReader
    name="The Garden Guide"
    :page="chosen.title"
    :page-shows="`Shows ${chosen.title}`"
    :pages-panel="PAGES_PANEL"
    :contents-panel="CONTENTS_PANEL"
  >
    <template #pages>
      <div ref="tree" class="contents">
        <MagiciansTree
          v-slot="{ row, current }"
          class="text-sm"
          role="tree"
          aria-label="Pages"
          :rows="roots"
          :selected="[chosen.id]"
          :showing="chosen.id"
          :tab-stop="tabStop"
          :name-of="nameOf"
          :says="says"
          @keydown="pressed"
        >
          <div
            class="flex items-center rounded"
            :class="current && 'bg-elevated font-medium'"
            :style="{ paddingInlineStart: `${row.depth}rem` }"
            :data-item="row.item.id"
          >
            <MagiciansTreeFold
              :open="open(row)"
              :holds="row.item.children.length > 0"
              :says="`${open(row) ? 'Hides' : 'Shows'} the pages in ${row.item.title}`"
              @toggle="toggle(row)"
            />
            <button
              type="button"
              tabindex="-1"
              aria-hidden="true"
              class="min-w-0 flex-1 truncate py-1 text-left"
              :title="says(row.item)"
              @click="choose(row.item)"
            >
              {{ row.item.title }}
            </button>
          </div>
        </MagiciansTree>
      </div>
    </template>
    <article class="min-h-0 flex-1 overflow-auto">
      <div class="page">
        <h1>{{ chosen.title }}</h1>
        <template v-for="section in chosen.sections" :key="section.id">
          <h2 :id="section.id">{{ section.title }}</h2>
          <p>{{ section.text }}</p>
        </template>
      </div>
    </article>
    <template #contents>
      <ul class="flex flex-col gap-1 text-sm">
        <li v-for="section in chosen.sections" :key="section.id">
          <a
            :href="`#${section.id}`"
            class="text-muted hover:text-default"
            :title="`Goes to ${section.title}`"
            >{{ section.title }}</a
          >
        </li>
      </ul>
    </template>
  </MagiciansReader>
</template>
