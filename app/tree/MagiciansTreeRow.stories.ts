import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { h, provide, reactive, watchEffect } from 'vue';
import MagiciansTreeRow from './MagiciansTreeRow.vue';
import { rowsOf } from './rows.ts';
import { treeStateKey } from './tree-state.ts';

interface Item {
  id: string;
  title: string;
  children: Item[];
}
const GUIDE: Item = {
  id: 'guide',
  title: 'Guide',
  children: [
    { id: 'write', title: 'Writing', children: [] },
    { id: 'compile', title: 'Compiling', children: [] },
  ],
};

/** What the row reads of its tree and its item, from which the story makes the component's props. */
interface Args {
  title: string;
  open: boolean;
  selected: boolean;
  showing: boolean;
}

// Storybook's types have no form for a generic component, so this one's `Meta` names none.
const meta: Meta = {
  title: 'Tree and reader/MagiciansTreeRow',
  component: MagiciansTreeRow,
  parameters: { controls: { include: ['title', 'open', 'selected', 'showing'] } },
  argTypes: {
    title: { control: 'text', description: 'The name of the item' },
    open: { control: 'boolean', description: 'Whether the rows that it holds show under it' },
    selected: { control: 'boolean', description: 'Whether the item is selected in the tree' },
    showing: { control: 'boolean', description: 'Whether the window shows the item' },
  },
};
export default meta;

export const Main: StoryObj<Args> = {
  args: { title: 'Guide', open: true, selected: true, showing: false },
  render: (args) => ({
    setup() {
      const state = reactive({
        selected: new Set<string>(),
        showing: undefined as string | undefined,
        tabStop: 'guide',
      });
      watchEffect(() => {
        state.selected = new Set(args.selected ? ['guide'] : []);
        state.showing = args.showing ? 'guide' : undefined;
      });
      provide(treeStateKey, state);
      return () => {
        const [row] = rowsOf([{ ...GUIDE, title: args.title }], () => args.open);
        return h('ul', { role: 'tree', 'aria-label': 'Pages', class: 'w-64 text-sm' }, [
          h(MagiciansTreeRow<Item>, {
            row: row!,
            nameOf: (item) => item.title,
            says: (item) => `Opens ${item.title}`,
            describe: () => undefined,
            draw: ({ row: drawn, selected, current }) => [
              h(
                'div',
                {
                  class: [
                    'rounded px-2 py-1',
                    selected && 'bg-muted',
                    current && 'ring-1 ring-primary ring-inset',
                  ],
                  style: { marginInlineStart: `${drawn.depth}rem` },
                },
                drawn.item.title,
              ),
            ],
          }),
        ]);
      };
    },
  }),
};
