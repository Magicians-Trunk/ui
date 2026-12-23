<script setup lang="ts">
/**
 * A toolbar and a list, each a tooltip group, beside the settings that turn each group on and off.
 */
import { computed, ref, shallowRef } from 'vue';
import { UButton } from '#components';
import MagiciansDropdownMenu from '../menus/MagiciansDropdownMenu.vue';
import MagiciansReasonButton from './MagiciansReasonButton.vue';
import MagiciansTooltip from './MagiciansTooltip.vue';
import MagiciansTooltipSettings from './MagiciansTooltipSettings.vue';
import type { TooltipGroupChoice } from './useTooltip.ts';
import { useMagiciansUnavailable } from './useMagiciansUnavailable.ts';

useMagiciansUnavailable();

const AREAS = [
  { label: 'Toolbar', value: 'toolbar', where: 'the toolbar' },
  { label: 'Documents', value: 'documents', where: 'the list of documents' },
] as const;
const groups = ref<Record<(typeof AREAS)[number]['value'], TooltipGroupChoice>>({
  toolbar: { shown: true, hideIcons: false },
  documents: { shown: true, hideIcons: false },
});

interface Page {
  id: number;
  title: string;
}
const pages = shallowRef<Page[]>([
  { id: 1, title: 'The plum tree at the end of the garden, and why it flowers so early' },
  { id: 2, title: 'Soil notes' },
]);
/** The id of the document that the person chose. */
const chosen = shallowRef<number>();
const forward = shallowRef(true);
const listed = computed(() => {
  const sorted = pages.value.toSorted((one, other) => one.title.localeCompare(other.title));
  return forward.value ? sorted : sorted.toReversed();
});

const actions = [
  {
    label: 'Order',
    title: 'Sets which document is first in the list',
    children: [
      { label: 'A to Z', title: 'Starts the list with A', onSelect: () => (forward.value = true) },
      { label: 'Z to A', title: 'Starts the list with Z', onSelect: () => (forward.value = false) },
    ],
  },
];

function add() {
  const id = Math.max(0, ...pages.value.map((page) => page.id)) + 1;
  pages.value = [...pages.value, { id, title: `Document ${id}` }];
}
function remove() {
  pages.value = pages.value.filter(({ id }) => id !== chosen.value);
  chosen.value = undefined;
}
</script>

<template>
  <div class="flex flex-wrap items-start gap-10 p-6">
    <section class="w-80" aria-label="Library">
      <div class="flex items-center gap-1" data-tooltip-group="toolbar" role="toolbar">
        <UButton label="New document" size="sm" title="Adds a document to the list" @click="add" />
        <UButton
          aria-label="Reverse the order"
          color="neutral"
          icon="i-lucide-arrow-down-up"
          size="sm"
          title="Lists the documents the other way round"
          variant="ghost"
          @click="forward = !forward"
        />
        <MagiciansReasonButton
          aria-label="Delete"
          color="neutral"
          icon="i-lucide-trash-2"
          size="sm"
          variant="ghost"
          says="Deletes the document that you chose"
          :reason="chosen ? undefined : 'Choose a document to delete first'"
          @click="remove"
        />
        <MagiciansDropdownMenu :items="actions">
          <UButton
            aria-label="More actions"
            color="neutral"
            icon="i-lucide-ellipsis"
            size="sm"
            title="Opens more actions for the list"
            variant="ghost"
          />
        </MagiciansDropdownMenu>
      </div>
      <div data-tooltip-group="documents">
        <ul class="mt-3 flex flex-col gap-1" aria-label="Documents">
          <li v-for="{ id, title } in listed" :key="id">
            <button
              type="button"
              class="block w-full truncate rounded px-2 py-1 text-left text-sm hover:bg-accented"
              :class="id === chosen && 'bg-elevated font-medium'"
              :aria-pressed="id === chosen"
              title="Chooses the document"
              @click="chosen = id"
            >
              {{ title }}
            </button>
          </li>
        </ul>
        <p class="mt-3 text-sm text-muted">
          Each document keeps its
          <span
            class="underline decoration-dotted"
            data-tooltip="always"
            title="A copy of a document as it was at one time"
            >snapshots</span
          >.
        </p>
      </div>
    </section>
    <MagiciansTooltipSettings v-model="groups" :areas="AREAS" />
    <MagiciansTooltip :groups="groups" />
  </div>
</template>
