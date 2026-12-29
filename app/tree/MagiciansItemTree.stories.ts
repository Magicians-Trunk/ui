import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { shallowRef, watch } from 'vue';
import MagiciansItemTree from './MagiciansItemTree.vue';

interface Item {
  id: string;
  title: string;
  children: Item[];
}
const item = (id: string, title: string, children: Item[] = []): Item => ({ id, title, children });
const ITEMS = [
  item('docs', 'docs', [
    item('docs/guide.md', 'guide.md'),
    item('docs/api', 'api', [item('docs/api/calls.md', 'calls.md')]),
  ]),
  item('README.md', 'README.md'),
];

/** The items of the tree and the chosen one, from which the story makes the component's props. */
interface Args {
  items: Item[];
  chosen: string;
}

// Storybook's types have no form for a generic component, so this one's `Meta` names none.
const meta: Meta = {
  title: 'Tree and reader/MagiciansItemTree',
  component: MagiciansItemTree,
  parameters: { controls: { include: ['items', 'chosen'] } },
  argTypes: {
    items: { control: 'object', description: 'The items, each with the items that it holds' },
    chosen: { control: 'text', description: 'The id of the chosen item' },
  },
};
export default meta;

/** Files in their folders, one of them marked. A click, Return or Space chooses a row. */
export const Main: StoryObj<Args> = {
  args: { items: ITEMS, chosen: 'README.md' },
  render: (args) => ({
    components: { MagiciansItemTree },
    setup() {
      const chosen = shallowRef(args.chosen);
      watch(
        () => args.chosen,
        (id) => (chosen.value = id),
      );
      return {
        args,
        chosen,
        nameOf: ({ title }: Item) => title,
        iconOf: ({ children }: Item) =>
          children.length > 0 ? 'i-lucide-folder' : 'i-lucide-file-text',
        foldSays: ({ title }: Item, open: boolean) => `${open ? 'Folds' : 'Opens'} ${title}`,
      };
    },
    template: `
      <MagiciansItemTree
        class="w-64 text-sm"
        aria-label="Files"
        :items="args.items"
        folds-key="story-items"
        :open-depth="2"
        :chosen="chosen"
        :name-of="nameOf"
        :icon-of="iconOf"
        :fold-says="foldSays"
        @choose="chosen = $event.id"
      >
        <template #marks="{ item }">
          <span v-if="item.id === 'docs/guide.md'" class="shrink-0 text-xs text-success">New</span>
        </template>
      </MagiciansItemTree>`,
  }),
};
