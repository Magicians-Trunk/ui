import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import UButton from '@nuxt/ui/components/Button.vue';
import UFormField from '@nuxt/ui/components/FormField.vue';
import UInput from '@nuxt/ui/components/Input.vue';
import MagiciansPanelBody from './MagiciansPanelBody.vue';
import MagiciansPanelSection from './MagiciansPanelSection.vue';

const meta: Meta<typeof MagiciansPanelBody> = {
  title: 'Panels/MagiciansPanelBody',
  component: MagiciansPanelBody,
};
export default meta;

const components = { MagiciansPanelBody, MagiciansPanelSection, UButton, UFormField, UInput };

/** Two groups under the panel's own buttons. The first group needs no heading. */
export const Main: StoryObj<typeof MagiciansPanelBody> = {
  render: (args) => ({
    components,
    setup: () => ({ args }),
    template: `
      <MagiciansPanelBody v-bind="args" class="h-80 w-64 border border-default">
        <template #buttons>
          <UButton
            aria-label="New Card"
            color="neutral"
            icon="i-lucide-plus"
            size="xs"
            title="Adds a card"
            variant="ghost"
          />
        </template>
        <MagiciansPanelSection>
          <UFormField label="Title"><UInput class="w-full" /></UFormField>
          <UFormField label="Notes"><UInput class="w-full" /></UFormField>
        </MagiciansPanelSection>
        <MagiciansPanelSection heading="Project Fields">
          <UFormField label="Label"><UInput class="w-full" /></UFormField>
          <UFormField label="Status"><UInput class="w-full" /></UFormField>
        </MagiciansPanelSection>
      </MagiciansPanelBody>`,
  }),
};

export const Empty: StoryObj<typeof MagiciansPanelBody> = {
  ...Main,
  args: { empty: 'Choose a card to see its details.' },
};
