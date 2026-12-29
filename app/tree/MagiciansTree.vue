<script setup lang="ts" generic="T extends TreeItem<T>">
/**
 * A tree of items, as GrimSpec's binder shows it: each item, and under an open one the list of
 * what it holds (`MagiciansTreeRow.vue`). Its name names a row, `describe` says what it is, so an
 * empty folder and a text differ, and a cut-off name is the row's tooltip. `explain` says what an
 * item is for, such as the Draft, in a tooltip that always shows. The
 * component that uses this draws the row itself, with a real button or link for each click. It
 * hears whether the row is selected, and whether it is the one the window shows, so it draws again
 * only when one of those changes. Its `nameOf`, `describe` and `explain` are the same functions from
 * one draw to the next, or every row draws again. The slot reads only its own props and reactive
 * state, since a row draws again only when one of those changes, not when the tree draws again.
 */
import { computed, provide } from 'vue';
import type { VNode } from 'vue';
import type { DrawnRow, Row, TreeItem } from './rows.ts';
import { treeStateKey } from './tree-state.ts';
import MagiciansTreeRow from './MagiciansTreeRow.vue';

const props = withDefaults(
  defineProps<{
    rows: Row<T>[];
    /** The items selected in the tree. */
    selected: string[];
    /** The item the window shows, which need not be the one chosen. */
    showing: string | undefined;
    tabStop: string | undefined;
    /** The name a row goes by. */
    nameOf: (item: T) => string;
    /** What an item is, as a screen reader says after its name, where it says anything. */
    describe?: (item: T) => string | undefined;
    /** What an item whose name is a term is for, which its tooltip always says. */
    explain?: (item: T) => string | undefined;
  }>(),
  { describe: () => undefined, explain: () => undefined },
);
const slots = defineSlots<{ default?(props: DrawnRow<T>): VNode[] }>();

/** Draws a row's own part, as the slot gives it: the same function on each draw, for every row. */
function draw(drawn: DrawnRow<T>) {
  return slots.default?.(drawn);
}

const selectedSet = computed(() => new Set(props.selected));
provide(treeStateKey, {
  get selected() {
    return selectedSet.value;
  },
  get showing() {
    return props.showing;
  },
  get tabStop() {
    return props.tabStop;
  },
});
</script>

<template>
  <ul>
    <MagiciansTreeRow
      v-for="row in props.rows"
      :key="row.item.id"
      :row="row"
      :name-of="nameOf"
      :describe="describe"
      :explain="explain"
      :draw="draw"
    />
  </ul>
</template>
