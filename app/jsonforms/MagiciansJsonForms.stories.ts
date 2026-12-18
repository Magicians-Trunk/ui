import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansJsonForms from '../app/components/MagiciansJsonForms.vue';

const meta: Meta<typeof MagiciansJsonForms> = {
  title: 'Wizards/MagiciansJsonForms',
  component: MagiciansJsonForms,
  args: {
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Shown in lists' },
        body: { type: 'string' },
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

/** Every control the renderers cover, and the notice for one they do not. */
export const Controls: StoryObj<typeof MagiciansJsonForms> = {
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
        { type: 'Group', label: 'More', elements: [control('pinned'), control('tags')] },
      ],
    },
  },
};

/** A Categorization is a wizard: one step per Category. */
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
  },
};

/** In a desktop app's window: the same controls, as the system draws them. */
export const NativeControls: StoryObj<typeof MagiciansJsonForms> = {
  args: { ...Controls.args, native: true },
};

/** While the page sends the form, each control says why it is disabled, in its tooltip. */
export const Sending: StoryObj<typeof MagiciansJsonForms> = {
  args: { ...Controls.args, disabled: true },
};

/** The same, as the system draws it in a desktop app's window. */
export const NativeSending: StoryObj<typeof MagiciansJsonForms> = {
  args: { ...Sending.args, native: true },
};

/** A read-only reference shows its label, with its id in the title. */
export const ReadOnlyReference: StoryObj<typeof MagiciansJsonForms> = {
  args: { uischema: control('stage'), data: { stage: 'p-2' } },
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
};

/**
 * A value the form opens with that is no choice, such as one a link fills in, shows by its label
 * with why in its tooltip. The form sends nothing for it until the person chooses.
 */
export const ShownOnlyValue: StoryObj<typeof MagiciansJsonForms> = {
  args: { uischema: control('state'), data: { state: 'claimed' } },
};

/** The same, as the system draws it in a desktop app's window. */
export const NativeShownOnlyValue: StoryObj<typeof MagiciansJsonForms> = {
  args: { ...ShownOnlyValue.args, native: true },
};

/** A field with a `maxLength` counts what it holds. Past the limit, the form gives its reason. */
export const CharacterCount: StoryObj<typeof MagiciansJsonForms> = {
  args: {
    uischema: {
      type: 'VerticalLayout',
      elements: [control('summary'), control('summary', { multi: true })],
    },
    data: { summary: 'Planned the next release.' },
  },
};
