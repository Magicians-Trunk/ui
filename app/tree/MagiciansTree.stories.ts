import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue';
import MagiciansTree from './MagiciansTree.vue';
import MagiciansTreeFold from './MagiciansTreeFold.vue';
import { useTreeFolds } from './useTreeFolds.ts';
import { useTreeKeys } from './useTreeKeys.ts';
import { flatRows, rowsOf } from './rows.ts';
import type { Row } from './rows.ts';

interface Item {
  id: string;
  title: string;
  children: Item[];
}
const item = (id: string, title: string, children: Item[] = []): Item => ({ id, title, children });
const ITEMS = [
  item('start', 'Getting started', [item('install', 'Install'), item('first', 'A first project')]),
  item('guide', 'Guide', [
    item('write', 'Writing', [item('styles', 'Styles'), item('notes', 'Notes')]),
    item('compile', 'Compiling'),
  ]),
  item('faq', 'Questions'),
];

/** A row's name: its title. */
const nameOf = ({ title }: Item) => title;

/** The items of the tree and the chosen one, from which the story makes the component's props. */
interface Args {
  items: Item[];
  selected: string;
}

// Storybook's types have no form for a generic component, so this one's `Meta` names none.
const meta: Meta = {
  title: 'Tree and reader/MagiciansTree',
  component: MagiciansTree,
  parameters: { controls: { include: ['items', 'selected'] } },
  argTypes: {
    items: { control: 'object', description: 'The items, each with the items that it holds' },
    selected: { control: 'text', description: 'The id of the chosen item' },
  },
};
export default meta;

/** Puts the focus on the row of an item, once it shows. */
async function focusItem(tree: HTMLElement, id: string) {
  await nextTick();
  tree.querySelector<HTMLElement>(`[data-item="${id}"]`)!.parentElement!.focus();
}

/** Puts the keys on a row, if there is one: Tab stops there, and the row takes the focus. */
function keysTo(tree: HTMLElement, focused: { value: string }, row: Row<Item> | undefined) {
  if (!row) {
    return;
  }
  focused.value = row.item.id;
  void focusItem(tree, row.item.id);
}

/**
 * A tree of pages, folded until the reader opens a section, as a docs site's Pages shows it. A
 * click on a fold button opens or folds a row, and a click on a title chooses it. The tree's keys
 * move the focus, fold and open, go to a typed name, and choose a row with Return or Space.
 */
export const Main: StoryObj<Args> = {
  args: { items: ITEMS, selected: 'start' },
  render: (args) => ({
    components: { MagiciansTree, MagiciansTreeFold },
    setup() {
      const { open, toggle, foldAll } = useTreeFolds('story-tree', { openDepth: 0 });
      const selected = shallowRef(args.selected);
      const focused = shallowRef(args.selected);
      watch(
        () => args.selected,
        (id) => (selected.value = focused.value = id),
      );
      const roots = computed(() => rowsOf(args.items, open));
      const rows = computed(() => flatRows(roots.value));
      // Tab stops on the row the keys are on, or on the first while that row is folded away.
      const tabStop = computed(() =>
        rows.value.some((row) => row.item.id === focused.value)
          ? focused.value
          : rows.value[0]?.item.id,
      );
      const tree = useTemplateRef<HTMLElement>('tree');
      const { pressed } = useTreeKeys<Item>({
        rows,
        nameOf,
        open,
        toggle,
        foldAll,
        moveTo: (row) => keysTo(tree.value!, focused, row),
        chose: (row) => (selected.value = row.item.id),
      });
      const says = (page: Item) => `Opens ${nameOf(page)}`;
      return { open, toggle, selected, focused, tabStop, roots, nameOf, says, pressed };
    },
    template: `
      <div ref="tree" class="contents">
      <MagiciansTree
        v-slot="{ row, current }"
        class="w-64 text-sm"
        role="tree"
        aria-label="Pages"
        :rows="roots"
        :selected="[selected]"
        :showing="selected"
        :tab-stop="tabStop"
        :name-of="nameOf"
        :says="says"
        @keydown="pressed"
      >
        <div
          class="flex items-center rounded"
          :class="current ? 'bg-muted ring-1 ring-primary ring-inset' : ''"
          :style="{ paddingInlineStart: row.depth + 'rem' }"
          :data-item="row.item.id"
        >
          <MagiciansTreeFold
            :open="open(row)"
            :holds="row.item.children.length > 0"
            :says="(open(row) ? 'Folds ' : 'Opens ') + row.item.title"
            @toggle="toggle(row)"
          />
          <button
            type="button"
            tabindex="-1"
            aria-hidden="true"
            class="min-w-0 flex-1 truncate py-1 text-left"
            :title="'Shows ' + row.item.title"
            @click="selected = focused = row.item.id"
          >
            {{ row.item.title }}
          </button>
        </div>
      </MagiciansTree>
      </div>`,
  }),
};
