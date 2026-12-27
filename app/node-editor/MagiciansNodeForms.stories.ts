import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { shallowRef } from 'vue';
import MagiciansNodeForms from './MagiciansNodeForms.vue';
import type { EditorNode, NodeSettings } from './types.ts';

/** The settings of a swap in the list. */
const swap = (from: string, to: string): NodeSettings => ({
  schema: {
    type: 'object',
    properties: {
      from: { title: 'Take out', type: 'string', description: 'Names what the order asks for.' },
      to: { title: 'Put in', type: 'string', description: 'Names what goes in for it.' },
    },
  },
  data: { from, to },
});
const NODES: EditorNode[] = [
  {
    id: 'dough',
    kind: 'step',
    label: 'Mix the dough',
    detail: 'The first step of the bake',
    bypassed: false,
    displayed: false,
    settings: {
      schema: {
        type: 'object',
        properties: {
          water: {
            title: 'Water',
            type: 'string',
            description: 'Says how much water goes in, as a share of the flour.',
            default: '65%',
          },
          salt: {
            title: 'Salt',
            type: 'boolean',
            description: 'Adds two parts of salt to a hundred of flour.',
            default: true,
          },
        },
      },
      data: { water: '70%', salt: true },
    },
  },
  {
    id: 'swaps',
    kind: 'list',
    label: 'Swaps',
    bypassed: false,
    displayed: false,
    rows: [
      {
        id: 'milk',
        label: 'Milk to oat milk',
        bypassed: false,
        settings: swap('Milk', 'Oat milk'),
      },
      { id: 'egg', label: 'Egg to linseed', bypassed: true, settings: swap('Egg', 'Linseed') },
    ],
  },
];

/** A node's settings with another value for one of them. */
const withValue = (settings: NodeSettings, name: string, value: unknown): NodeSettings => ({
  ...settings,
  data: { ...settings.data, [name]: value },
});

/** The nodes, each with the changes that the person makes in the story. */
function bakery() {
  const nodes = shallowRef(NODES);
  const change = (id: string, made: (node: EditorNode) => Partial<EditorNode>) =>
    (nodes.value = nodes.value.map((node) => (node.id === id ? { ...node, ...made(node) } : node)));
  return {
    nodes,
    set: (id: string, name: string, value: unknown) =>
      change(id, ({ settings }) => ({ settings: withValue(settings!, name, value) })),
    setRow: (id: string, row: string, name: string, value: unknown) =>
      change(id, ({ rows }) => ({
        rows: rows!.map((each) =>
          each.id === row ? { ...each, settings: withValue(each.settings!, name, value) } : each,
        ),
      })),
    bypassRow: (id: string, row: string, bypassed: boolean) =>
      change(id, ({ rows }) => ({
        rows: rows!.map((each) => (each.id === row ? { ...each, bypassed } : each)),
      })),
    reorder: (id: string, order: string[]) =>
      change(id, ({ rows }) => ({
        rows: order.map((row) => rows!.find((each) => each.id === row)!),
      })),
  };
}

const meta: Meta<typeof MagiciansNodeForms> = {
  title: 'Node editor/MagiciansNodeForms',
  component: MagiciansNodeForms,
};
export default meta;

type Story = StoryObj<typeof MagiciansNodeForms>;

/** The settings of a step and the rows of a list, one under the other. */
export const Default: Story = {
  render: () => ({
    components: { MagiciansNodeForms },
    setup: bakery,
    template: `
      <MagiciansNodeForms class="max-w-md" :nodes="nodes" @setting="set" @row-setting="setRow"
        @bypass-row="bypassRow" @reorder="reorder" />`,
  }),
};

/** Forms that the person can't change, with why in each tooltip. */
export const ReadOnly: Story = {
  args: { nodes: NODES, readOnly: 'The oven runs, so the steps stay as they are.' },
};
