import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansJsonForms from './MagiciansJsonForms.vue';

const meta: Meta<typeof MagiciansJsonForms> = {
  title: 'Forms/MagiciansJsonForms',
  component: MagiciansJsonForms,
  args: {
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Shown in lists' },
        body: { type: 'string', maxLength: 2000 },
        summary: { type: 'string', maxLength: 140 },
        stars: { type: 'integer', minimum: 0, maximum: 5, description: 'Rates it out of 5' },
        pinned: { type: 'boolean', description: 'Keeps it at the top of the list' },
        color: { type: 'string', enum: ['red', 'blue'], description: 'Colours its row' },
        size: {
          description: 'Sets how much room it takes',
          oneOf: [
            { const: 's', title: 'Small' },
            { const: 'l', title: 'Large' },
          ],
        },
        stage: {
          readOnly: true,
          oneOf: [
            { const: 'p-1', title: 'Planning' },
            { const: 'p-2', title: 'Building' },
          ],
        },
        state: {
          type: 'string',
          enum: ['open', 'done'],
          oneOf: [
            { const: 'open', title: 'Open' },
            {
              const: 'claimed',
              title: 'Claimed',
              readOnly: true,
              description: 'Sets the state by hand, and ends the claim. Only a claim sets Claimed.',
            },
            { const: 'done', title: 'Done' },
          ],
        },
        tags: { type: 'array', items: { type: 'string' } },
        values: { type: 'object', additionalProperties: { type: 'string' } },
        issue: { anyOf: [{ type: 'string' }, { type: 'null' }], description: 'None clears it' },
      },
      required: ['title'],
    },
    data: {},
  },
};
export default meta;

const control = (name: string, options?: Record<string, unknown>) => ({
  type: 'Control',
  scope: `#/properties/${name}`,
  ...(options && { options }),
});

/** Hides the control of the step that a wizard opens on, for a form with no steps. */
const withoutSteps = { lastStep: { table: { disable: true } } };

/**
 * Every control that the renderers cover, and the notice for one they do not. Stage is a read-only
 * reference, which shows its label. State opens with a value that is no choice, so the form sends
 * nothing for it until the person chooses one. Body and Summary count what they hold.
 */
export const Main: StoryObj<typeof MagiciansJsonForms> = {
  args: {
    uischema: {
      type: 'VerticalLayout',
      elements: [
        { type: 'Label', text: 'Every control the renderers cover.' },
        control('title'),
        control('body', { multi: true }),
        control('values', { secret: true }),
        control('issue', { placeholder: 'owner/repo#123' }),
        {
          type: 'HorizontalLayout',
          elements: [control('stars'), control('color'), control('size')],
        },
        control('summary'),
        control('stage'),
        control('state'),
        { type: 'Group', label: 'More', elements: [control('pinned'), control('tags')] },
      ],
    },
    data: {
      body: 'The release has two parts.',
      summary: 'Planned the next release.',
      stage: 'p-2',
      state: 'claimed',
    },
    native: false,
    disabled: false,
  },
  argTypes: withoutSteps,
};

/**
 * A Categorization is a wizard: one step per Category. The form reads `lastStep` only as it opens, so
 * a change of it opens the form again.
 */
export const Wizard: StoryObj<typeof MagiciansJsonForms> = {
  args: {
    uischema: {
      type: 'Categorization',
      elements: [
        { type: 'Category', label: 'Name', elements: [control('title')] },
        { type: 'Category', label: 'Body', elements: [control('body', { multi: true })] },
        { type: 'Category', label: 'Options', elements: [control('pinned'), control('color')] },
      ],
    },
    lastStep: false,
  },
  render: (args) => ({
    components: { MagiciansJsonForms },
    setup: () => ({ args }),
    template: '<MagiciansJsonForms :key="String(args.lastStep)" v-bind="args" />',
  }),
};

/**
 * A field that a link fills in with an id shows the name that its `labelFrom` query answers, with
 * the id in the title.
 */
export const ReferenceByLabel: StoryObj<typeof MagiciansJsonForms> = {
  args: {
    uischema: control('title', {
      readonly: true,
      labelFrom: { query: 'node.get', input: 'id', label: 'label' },
    }),
    data: { title: '00000000-0000-4000-8000-000000000001' },
    askQuery: () => Promise.resolve({ label: 'Plant the plums' }),
  },
  argTypes: withoutSteps,
};
