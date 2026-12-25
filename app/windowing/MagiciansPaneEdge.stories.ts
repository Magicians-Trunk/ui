import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { createLayout } from './layout.ts';
import type { Group, LayoutNode } from './layout.ts';
import MagiciansPaneEdge from './MagiciansPaneEdge.vue';

const meta: Meta<typeof MagiciansPaneEdge> = {
  title: 'Windowing/MagiciansPaneEdge',
  component: MagiciansPaneEdge,
  decorators: [
    () => ({ template: '<div class="relative h-40 w-96 border border-default"><story /></div>' }),
  ],
};
export default meta;

const group = (id: string, panel: string): Group => ({
  type: 'group',
  id,
  panels: [panel],
  active: panel,
  collapsed: false,
});
const names: Record<string, string> = { binder: 'Binder', page: 'Editor' };
const nameOf = ({ id }: LayoutNode) => ({ name: names[id]!, said: `the ${names[id]}` });

/** The edge between the binder and the editor. Its name says what a drag resizes. */
export const Main: StoryObj<typeof MagiciansPaneEdge> = {
  args: {
    edge: {
      splitId: 'window',
      index: 0,
      dir: 'row',
      enabled: true,
      opens: false,
      rect: { x: 128, y: 0, w: 6, h: 160 },
      share: 33,
    },
    layout: {
      ...createLayout(),
      root: {
        type: 'split',
        id: 'window',
        dir: 'row',
        children: [group('binder', 'binder'), group('page', 'page')],
        sizes: [1, 2],
        collapsed: false,
      },
    },
    keep: 'page',
    nameOf,
  },
};
