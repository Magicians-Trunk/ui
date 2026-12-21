import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansTooltipBubble from './MagiciansTooltipBubble.vue';

/** The tooltip's look alone, beside a given rect: what a view that draws for another uses. */
const meta: Meta<typeof MagiciansTooltipBubble> = {
  title: 'Tooltips/MagiciansTooltipBubble',
  component: MagiciansTooltipBubble,
  args: {
    text: 'Sign in to open the Library.',
    rect: { x: 40, y: 40, w: 120, h: 32 },
    by: 'control',
    lead: undefined,
    room: undefined,
    textSize: '1rem',
    holds: false,
  },
  render: (args) => ({
    components: { MagiciansTooltipBubble },
    setup: () => ({ args }),
    template: `
      <div
        class="fixed rounded border border-dashed border-muted"
        :style="{ left: args.rect.x + 'px', top: args.rect.y + 'px', width: args.rect.w + 'px', height: args.rect.h + 'px' }"
      />
      <MagiciansTooltipBubble v-bind="args" />`,
  }),
};
export default meta;

/**
 * The tooltip goes below its rect. With no `room` below, it goes above, and with none there either,
 * it goes to the side.
 */
export const Main: StoryObj<typeof MagiciansTooltipBubble> = {};
