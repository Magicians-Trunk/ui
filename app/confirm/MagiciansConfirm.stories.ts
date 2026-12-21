import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansConfirm from './MagiciansConfirm.vue';

const meta: Meta<typeof MagiciansConfirm> = {
  title: 'Forms/MagiciansConfirm',
  component: MagiciansConfirm,
  // What runs on the same thing: nothing, this button's own command, or another one.
  argTypes: { busy: { control: 'select', options: [undefined, 'Remove', 'Stop'] } },
};
export default meta;

const remove = {
  label: 'Remove from The Trunk',
  icon: 'i-lucide-folder-minus',
  title: 'Remove The Garden from The Trunk?',
  confirm: 'Snapshot and remove The Garden',
  color: 'error' as const,
  name: 'Remove',
  doing: 'Removing...',
};
const facts = `<p>The Trunk takes a snapshot first. These go:</p>
  <ul class="mt-1 list-disc pl-5">
    <li><strong>SERVICEs:</strong> notes, wiki</li>
    <li><strong>Database:</strong> garden</li>
  </ul>
  <p class="mt-2">These stay, so you can add it back:</p>
  <ul class="mt-1 list-disc pl-5">
    <li><strong>Folder:</strong> <code>/Users/ann/garden</code></li>
    <li><strong>Snapshots: 2</strong></li>
  </ul>`;
const render = (args: InstanceType<typeof MagiciansConfirm>['$props']) => ({
  components: { MagiciansConfirm },
  setup: () => ({ args }),
  template: `<MagiciansConfirm v-bind="args">${facts}</MagiciansConfirm>`,
});

export const Main: StoryObj<typeof MagiciansConfirm> = {
  args: { ...remove, busy: undefined, reason: undefined, blocked: undefined },
  render,
};

/** The dialog first reads what it shows, with a skeleton while it reads. */
export const ReadsFirst: StoryObj<typeof MagiciansConfirm> = {
  args: { ...remove, prepare: () => new Promise((resolve) => setTimeout(resolve, 1500)) },
  render,
};
