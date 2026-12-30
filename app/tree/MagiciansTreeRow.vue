<script setup lang="ts" generic="T extends TreeItem<T>">
/**
 * One row of a tree (`MagiciansTree.vue`), and under an open one the rows of what it holds. Each
 * row reads its own state from the tree, so a change of selection draws again only the rows it
 * selects or lets go. The row with the focus has a 2px outline in the full colour, inside it, as
 * the rows of other lists have, twice the 1px ring of the chosen row.
 */
import { computed, inject } from 'vue';
import type { FunctionalComponent, VNode } from 'vue';
import type { DrawnRow, Row, TreeItem } from './rows.ts';
import { treeStateKey } from './tree-state.ts';

// The row draws itself, for the rows of what its item holds.
defineOptions({ name: 'MagiciansTreeRow' });
const props = defineProps<{
  row: Row<T>;
  /** The name a row goes by. */
  nameOf: (item: T) => string;
  /** What an item is, as a screen reader says after its name, where it says anything. */
  describe: (item: T) => string | undefined;
  /** What an item whose name is a term is for, which its tooltip always says. */
  explain: (item: T) => string | undefined;
  /**
   * Draws what the row shows, as the tree's user gives it. A slot would make the row draw again
   * with every draw of the tree, so the tree gives the same function each time instead.
   */
  draw: (drawn: DrawnRow<T>) => VNode[] | undefined;
}>();

// A row is only ever drawn inside its tree, which gives the state.
const tree = inject(treeStateKey)!;
const selected = computed(() => tree.selected.has(props.row.item.id));
const current = computed(() => props.row.item.id === tree.showing);
const tabStop = computed(() => props.row.item.id === tree.tabStop);
const explained = computed(() => props.explain(props.row.item));

/** What the row shows, which draws again only when its row, its selection or what it reads changes. */
const Drawn: FunctionalComponent<DrawnRow<T>> = (drawn) => props.draw(drawn);
</script>

<template>
  <li
    class="outline-none [&:focus-visible>div]:outline-2 [&:focus-visible>div]:-outline-offset-2 [&:focus-visible>div]:outline-primary"
    :aria-current="current ? 'true' : undefined"
    :aria-description="describe(row.item)"
    :aria-expanded="row.item.children.length > 0 ? row.shown.length > 0 : undefined"
    :aria-label="nameOf(row.item)"
    :aria-level="row.depth + 1"
    :aria-posinset="row.place"
    :aria-selected="selected"
    :aria-setsize="row.beside"
    :data-tooltip="explained === undefined ? 'name' : 'always'"
    :title="explained ?? nameOf(row.item)"
    role="treeitem"
    :tabindex="tabStop ? 0 : -1"
  >
    <Drawn :row="row" :selected="selected" :current="current" />
    <ul v-if="row.shown.length > 0" role="group">
      <MagiciansTreeRow
        v-for="inner in row.shown"
        :key="inner.item.id"
        :row="inner"
        :name-of="nameOf"
        :describe="describe"
        :explain="explain"
        :draw="draw"
      />
    </ul>
  </li>
</template>
