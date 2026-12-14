import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansConfirm from '../app/components/MagiciansConfirm.vue';

const meta: Meta<typeof MagiciansConfirm> = {
  title: 'Forms/MagiciansConfirm',
  component: MagiciansConfirm,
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

export const Remove: StoryObj<typeof MagiciansConfirm> = { args: remove, render };

export const Running: StoryObj<typeof MagiciansConfirm> = {
  args: { ...remove, busy: 'Remove' },
  render,
};

export const Waiting: StoryObj<typeof MagiciansConfirm> = {
  args: { ...remove, busy: 'Stop' },
  render,
};

export const Unavailable: StoryObj<typeof MagiciansConfirm> = {
  args: { ...remove, reason: 'Only an install admin can remove a PROJECT.' },
  render,
};

export const ReadsFirst: StoryObj<typeof MagiciansConfirm> = {
  args: { ...remove, prepare: () => new Promise((resolve) => setTimeout(resolve, 1500)) },
  render,
};

export const Blocked: StoryObj<typeof MagiciansConfirm> = {
  args: {
    label: 'Restore',
    title: 'Restore the latest snapshot?',
    confirm: 'Restore it',
    blocked: 'There is no snapshot yet',
  },
  render: (args) => ({
    components: { MagiciansConfirm },
    setup: () => ({ args }),
    template:
      '<MagiciansConfirm v-bind="args"><p>There is no snapshot yet. Take one first.</p></MagiciansConfirm>',
  }),
};
