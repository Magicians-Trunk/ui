import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import UButton from '@nuxt/ui/components/Button.vue';
import MagiciansTooltip from '../app/components/MagiciansTooltip.vue';
import { useMagiciansUnavailable } from '../app/composables/useMagiciansUnavailable.ts';

const meta: Meta<typeof MagiciansTooltip> = {
  title: 'Shell/MagiciansTooltip',
  component: MagiciansTooltip,
  // The story mounts the tooltip itself, with its own text size.
  parameters: { ownTooltip: true },
  render: (args) => ({
    components: { MagiciansTooltip, UButton },
    setup() {
      useMagiciansUnavailable();
      return { args };
    },
    template: `
      <div class="flex gap-2 p-4">
        <UButton title="Adds a project to this Trunk.">Add project</UButton>
        <UButton aria-disabled="true" title="Sign in to add a project.">Add project</UButton>
        <MagiciansTooltip v-bind="args" />
      </div>`,
  }),
};
export default meta;

type Story = StoryObj<typeof MagiciansTooltip>;

export const Default: Story = {};
export const LargeText: Story = { args: { textSize: '1.5rem' } };

/**
 * A link whose name is in parts, as a search result's path, title and text sit side by side, cut
 * off to fit. Its tooltip gives the whole name, with a space where two parts meet, before what the
 * link does.
 */
export const CutOffNameInParts: Story = {
  render: (args) => ({
    components: { MagiciansTooltip },
    setup: () => ({ args }),
    template: `
      <div class="w-64 p-4">
        <a href="#the-tab" title="Opens the page at the heading it names" class="flex">
          <span class="truncate space-x-1">
            <span>Compile &gt;</span><span>The Compile Tab</span><span>At the top of the tab, Format is the compile format the project compiles with.</span>
          </span>
        </a>
        <MagiciansTooltip v-bind="args" />
      </div>`,
  }),
};
