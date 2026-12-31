import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansToolButton from '../toolbar/MagiciansToolButton.vue';
import MagiciansPanelControls from './MagiciansPanelControls.vue';
import MagiciansPanelTabs from './MagiciansPanelTabs.vue';

const meta: Meta<typeof MagiciansPanelTabs> = {
  title: 'Windowing/MagiciansPanelTabs',
  component: MagiciansPanelTabs,
};
export default meta;

/**
 * The second document has no title, so its first line stands in, in grey italic. The Launcher's tab
 * can't close, and says why. The page from outside is sandboxed, and the last one still loads.
 */
export const Main: StoryObj<typeof MagiciansPanelTabs> = {
  args: {
    label: 'Open documents',
    active: 'draft',
    focused: 'draft',
    carried: undefined,
    canCollapse: true,
    movable: true,
    showOnPress: true,
    tabMenus: false,
    ownList: false,
    tabs: [
      { id: 'draft', title: 'Chapter One', says: 'Shows Chapter One', closable: true },
      {
        id: 'note',
        title: 'It was a dark and stormy night',
        untitled: true,
        says: 'Shows It was a dark and stormy night',
        closable: true,
      },
      {
        id: 'home',
        title: 'Launcher',
        closable: true,
        closeRefused: 'The Installer is working here, so this tab stays open.',
      },
      {
        id: 'out',
        title: 'example.com',
        closable: true,
        icon: { name: 'i-lucide-shield', label: 'Sandboxed' },
      },
      {
        id: 'stopped',
        title: 'Warnings (4)',
        icon: { name: 'i-lucide-circle-alert', label: 'The compile stops.', error: true },
      },
      { id: 'slow', title: 'Loading', closable: true, loading: true },
    ],
  },
};

/**
 * More tabs than fit, so the bar scrolls sideways, and its "..." button lists every tab. Winter is
 * a preview. Autumn has no title, so its first line stands in.
 */
export const MoreThanFit: StoryObj<typeof MagiciansPanelTabs> = {
  args: {
    label: 'Open documents',
    active: 'winter',
    focused: 'winter',
    canCollapse: true,
    tabs: [
      ...['Spring', 'Summer', 'Soil', 'Seeds', 'Water', 'Tools', 'Beds', 'Bees'].map((title) => ({
        id: title.toLowerCase(),
        title,
        says: `Shows ${title}`,
        closable: true,
      })),
      { id: 'autumn', title: 'The leaves came down', untitled: true, closable: true },
      { id: 'winter', title: 'Winter', says: 'Shows Winter', preview: true, closable: true },
    ],
  },
  decorators: [() => ({ template: '<div class="w-96"><story /></div>' })],
};

/** Two groups, each with both of its buttons. Only the first has the focus, which its tab shows. */
export const Buttons: StoryObj<typeof MagiciansPanelTabs> = {
  render: () => ({
    components: { MagiciansPanelControls, MagiciansPanelTabs },
    setup: () => ({
      groups: ['Primary Side Bar', 'Secondary Side Bar'],
      tabs: [
        { id: 'details', title: 'Details', says: 'Shows the details of the document' },
        { id: 'history', title: 'History', says: 'Shows the versions of the document' },
      ],
    }),
    template: `
      <div class="grid grid-cols-2 gap-4">
        <div v-for="(group, at) in groups" :key="group" class="border border-default">
          <MagiciansPanelTabs
            :label="group"
            :tabs="tabs"
            active="details"
            :focused="at === 0 ? 'details' : undefined"
            can-collapse
          >
            <template #controls><MagiciansPanelControls can-pop-out /></template>
          </MagiciansPanelTabs>
          <p class="bg-default p-3 text-sm">The details of the document.</p>
        </div>
      </div>`,
  }),
};

/** The first two tabs, which the person chose together. A close, a move or a drag acts on both. */
export const SeveralChosen: StoryObj<typeof MagiciansPanelTabs> = {
  args: {
    label: 'Open documents',
    active: 'draft',
    focused: 'draft',
    chosen: ['draft', 'notes'],
    tabs: [
      { id: 'draft', title: 'Chapter One', says: 'Shows Chapter One', closable: true },
      { id: 'notes', title: 'Notes', says: 'Shows Notes', closable: true },
      { id: 'history', title: 'History', says: 'Shows History', closable: true },
    ],
  },
};

/** The button that adds a tab, right after the last one. */
export const WithAdd: StoryObj<typeof MagiciansPanelTabs> = {
  args: {
    label: 'Open documents',
    active: 'draft',
    tabs: [
      { id: 'draft', title: 'Chapter One', says: 'Shows Chapter One', closable: true },
      { id: 'history', title: 'History', says: 'Shows History', closable: true },
    ],
  },
  render: (args) => ({
    components: { MagiciansPanelTabs, MagiciansToolButton },
    setup: () => ({ args }),
    template: `
      <MagiciansPanelTabs v-bind="args">
        <template #add>
          <MagiciansToolButton icon="i-lucide-plus" label="Add Tab" says="Adds a tab to this group" />
        </template>
      </MagiciansPanelTabs>`,
  }),
};

/** Two pinned tabs, then five others. */
const PINNED = [
  { id: 'plan', title: 'Garden plan', says: 'Shows Garden plan', pinned: true, closable: true },
  { id: 'log', title: 'Log', symbol: 'i-lucide-history', pinned: true, closable: true },
  ...['Spring', 'Summer', 'Soil', 'Seeds', 'Water'].map((title) => ({
    id: title.toLowerCase(),
    title,
    says: `Shows ${title}`,
    closable: true,
  })),
];

/**
 * Two pinned tabs, each with a pin in place of its close button. They stay in sight as the others scroll
 * under them.
 */
export const Pinned: StoryObj<typeof MagiciansPanelTabs> = {
  args: { label: 'Open documents', active: 'water', focused: 'water', tabs: PINNED },
  decorators: [() => ({ template: '<div class="w-lg"><story /></div>' })],
};

/** Each pinned tab shows a part of its name. */
export const PinnedSmaller: StoryObj<typeof MagiciansPanelTabs> = {
  args: { ...Pinned.args, pinned: { size: 'shrink' } },
};

/** Each pinned tab shows its symbol, or the first letter of its name. */
export const PinnedCompact: StoryObj<typeof MagiciansPanelTabs> = {
  args: { ...Pinned.args, pinned: { size: 'compact' } },
};

/** The pinned tabs have a row of their own over the others. */
export const PinnedRow: StoryObj<typeof MagiciansPanelTabs> = {
  args: { ...Pinned.args, pinned: { ownRow: true } },
};
