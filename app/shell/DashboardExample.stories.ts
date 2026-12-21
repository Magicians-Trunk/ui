import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { exampleOf } from '../../.storybook/example.ts';
import DashboardExample from './DashboardExample.vue';
import code from './DashboardExample.vue?raw';

const meta: Meta<typeof DashboardExample> = {
  title: 'Dashboard frame/Example',
  component: DashboardExample,
  // The example mounts the page's one tooltip itself.
  parameters: { ...exampleOf(code, 'shell'), ownTooltip: true },
};
export default meta;

/**
 * The dashboard of a SERVICE. A SERVICE still uses the first secret, so its delete fails and says
 * why.
 */
export const Example: StoryObj<typeof DashboardExample> = {};
