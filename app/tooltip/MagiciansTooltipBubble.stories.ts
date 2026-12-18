import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansTooltipBubble from '../app/components/MagiciansTooltipBubble.vue';
import { cursorAt } from '../app/tooltip/place.ts';

/** The tooltip's look alone, beside a given rect: what a view that draws for another uses. */
const meta: Meta<typeof MagiciansTooltipBubble> = {
  title: 'Shell/MagiciansTooltipBubble',
  component: MagiciansTooltipBubble,
  args: {
    text: 'Sign in to open the Library.',
    rect: { x: 40, y: 40, w: 120, h: 32 },
    by: 'control',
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

type Story = StoryObj<typeof MagiciansTooltipBubble>;

export const Below: Story = {};
export const LargeText: Story = { args: { textSize: '1.5rem' } };
/** With no room below, it goes above. With none above either, it goes to the side. */
export const NearTheBottom: Story = {
  args: { rect: { x: 40, y: 200, w: 120, h: 32 }, room: { w: 400, h: 240 } },
};
/** A tooltip the pointer brought: below the cursor's arrow and right of its hot spot. */
export const AtThePointer: Story = { args: { rect: cursorAt({ x: 100, y: 56 }), by: 'pointer' } };
/** The page's own tooltip, which the pointer can cross onto and rest on. */
export const HoldsThePointer: Story = { args: { holds: true } };
