<script setup lang="ts" generic="T extends TreeItem<T>">
/**
 * A tree of items to look through and to choose from, whose items nobody can change here, such as the
 * files that a command writes. Each row has its fold button, its icon and its name, and what the
 * `marks` slot draws after the name. The tree is one stop for the Tab key, and takes the keys of every
 * tree (`useTreeKeys`). The keys pass a row by, and a click, Return or Space chooses it. Its folds
 * last while the app is open, by `folds-key`. Every other attribute goes to the tree.
 */
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import type { ComponentPublicInstance } from 'vue';
import { UIcon } from '#components';
import MagiciansTree from './MagiciansTree.vue';
import MagiciansTreeFold from './MagiciansTreeFold.vue';
import { flatRows, rowsOf } from './rows.ts';
import type { Row, TreeItem } from './rows.ts';
import { useTreeFolds } from './useTreeFolds.ts';
import { useTreeKeys } from './useTreeKeys.ts';

const props = withDefaults(
  defineProps<{
    items: T[];
    /** What names the tree's folds in the app. */
    foldsKey: string;
    /** How many levels show their items at first. */
    openDepth: number;
    /** The item chosen, by its ID. */
    chosen?: string | undefined;
    /** The name a row goes by. */
    nameOf: (item: T) => string;
    /** The icon of an item, which can differ while the item shows what it holds. */
    iconOf: (item: T, open: boolean) => string;
    /** What the fold button does, for its tooltip. */
    foldSays: (item: T, open: boolean) => string;
    /** What an item is, as a screen reader says after its name, where it says anything. */
    describe?: (item: T) => string | undefined;
    /** What a row's tooltip says always, where it says more than a name that is cut off. */
    explain?: (item: T) => string | undefined;
  }>(),
  { chosen: undefined, describe: () => undefined, explain: () => undefined },
);
const emit = defineEmits<{
  /** The person chose an item. */
  choose: [item: T];
}>();
defineSlots<{
  /** What stands after the name of an item. */
  marks?: (scope: { item: T }) => unknown;
}>();

const { open, toggle, foldAll } = useTreeFolds(props.foldsKey, { openDepth: props.openDepth });
const roots = computed(() => rowsOf(props.items, open));
const rows = computed(() => flatRows(roots.value));
/** The row that the person moved the keys to. */
const reached = ref<string>();
/** The row that Tab stops on: the one that the keys are on, or the chosen one, or the first. */
const tabStop = computed(() => {
  const ids = rows.value.map(({ item }) => item.id);
  return [reached.value, props.chosen, ids[0]].find((id) => id !== undefined && ids.includes(id));
});
const selected = computed(() => (props.chosen === undefined ? [] : [props.chosen]));

const tree = useTemplateRef<ComponentPublicInstance>('tree');
/** Puts the keys on a row, if there is one. A choice can take the tree away first. */
async function moveTo(row: Row<T> | undefined) {
  if (row === undefined) {
    return;
  }
  const { id } = row.item;
  reached.value = id;
  await nextTick();
  const root: HTMLElement | undefined = tree.value?.$el;
  [...(root?.querySelectorAll<HTMLElement>('[data-item]') ?? [])]
    .find(({ dataset }) => dataset.item === id)
    ?.parentElement!.focus();
}

/** Chooses the row that a person presses, and puts the keys on it. */
function pressedOn(row: Row<T>) {
  emit('choose', row.item);
  void moveTo(row);
}

const { pressed } = useTreeKeys<T>({
  rows,
  nameOf: (item) => props.nameOf(item),
  open,
  toggle,
  foldAll,
  moveTo: (row) => void moveTo(row),
  chose: ({ item }) => emit('choose', item),
});
</script>

<template>
  <MagiciansTree
    ref="tree"
    role="tree"
    :rows="roots"
    :selected="selected"
    :showing="undefined"
    :tab-stop="tabStop"
    :name-of="nameOf"
    :describe="describe"
    :explain="explain"
    @keydown="pressed"
  >
    <template #default="{ row, selected: isChosen }">
      <div
        class="flex items-center rounded"
        :class="isChosen ? 'bg-muted ring-1 ring-primary ring-inset' : ''"
        :data-item="row.item.id"
        :style="{ paddingInlineStart: `${row.depth}rem` }"
      >
        <MagiciansTreeFold
          :open="open(row)"
          :holds="row.item.children.length > 0"
          :says="foldSays(row.item, open(row))"
          @toggle="toggle(row)"
        />
        <button
          type="button"
          tabindex="-1"
          aria-hidden="true"
          class="flex min-w-0 flex-1 items-center gap-1.5 py-1 text-left select-none"
          data-choose-item
          :data-tooltip="explain(row.item) === undefined ? 'name' : 'always'"
          :title="explain(row.item) ?? nameOf(row.item)"
          @click="pressedOn(row)"
          @mousedown.prevent
        >
          <UIcon class="size-4 shrink-0 text-muted" :name="iconOf(row.item, open(row))" />
          <span class="truncate">{{ nameOf(row.item) }}</span>
          <slot name="marks" :item="row.item" />
        </button>
      </div>
    </template>
  </MagiciansTree>
</template>
