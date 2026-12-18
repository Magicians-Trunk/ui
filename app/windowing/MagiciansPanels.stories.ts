import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansPanelControls from '../app/components/MagiciansPanelControls.vue';
import MagiciansPanelDrop from '../app/components/MagiciansPanelDrop.vue';
import MagiciansPanelGutter from '../app/components/MagiciansPanelGutter.vue';
import MagiciansPanelStrip from '../app/components/MagiciansPanelStrip.vue';
import MagiciansPanelTabs from '../app/components/MagiciansPanelTabs.vue';

const meta: Meta<typeof MagiciansPanelTabs> = {
  title: 'Shell/MagiciansPanelTabs',
  component: MagiciansPanelTabs,
  decorators: [() => ({ template: '<div class="relative w-96"><story /></div>' })],
};
export default meta;

/** A side panel's two tabs, the way GrimSpec's inspector holds them. */
export const SidePanel: StoryObj<typeof MagiciansPanelTabs> = {
  args: {
    label: 'Inspector',
    active: 'details',
    focused: 'details',
    canCollapse: true,
    tabs: [
      { id: 'details', title: 'Inspector', says: "Shows the open document's details" },
      { id: 'history', title: 'History', says: 'Shows the steps Undo can take back' },
    ],
  },
};

/** Tabs that close, one of which refuses, with a sandboxed page and one that still loads. */
export const Closing: StoryObj<typeof MagiciansPanelTabs> = {
  args: {
    label: 'Tabs',
    active: 'home',
    canCollapse: false,
    tabs: [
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
      { id: 'slow', title: 'Loading', closable: true, loading: true },
    ],
  },
};

/** Open documents, one with no title of its own, which goes by its first line in grey italic. */
export const Untitled: StoryObj<typeof MagiciansPanelTabs> = {
  args: {
    label: 'Open documents',
    active: 'draft',
    movable: true,
    tabs: [
      { id: 'draft', title: 'Chapter One', says: 'Shows Chapter One', closable: true },
      {
        id: 'note',
        title: 'It was a dark and stormy night',
        untitled: true,
        says: 'Shows It was a dark and stormy night',
        closable: true,
      },
    ],
  },
};

/** The edge between two panels. Focus it and use the arrow keys. */
export const Gutter: StoryObj<typeof MagiciansPanelGutter> = {
  render: (args) => ({
    components: { MagiciansPanelGutter },
    setup: () => ({ args }),
    template: '<MagiciansPanelGutter v-bind="args" class="h-40 w-1.5" />',
  }),
  args: {
    dir: 'row',
    enabled: true,
    label: 'Binder width',
    resizes: 'the binder',
    share: 20,
  },
};

/** A collapsed panel's strip. */
export const Strip: StoryObj<typeof MagiciansPanelStrip> = {
  render: (args) => ({
    components: { MagiciansPanelStrip },
    setup: () => ({ args }),
    template: '<MagiciansPanelStrip v-bind="args" class="h-40 w-(--windowing-row)" />',
  }),
  args: { label: 'Binder', says: 'Brings back Binder', upright: true },
};

/** A folded group's strip, with a button for each tab that brings the group back on that tab. */
export const StripOfTabs: StoryObj<typeof MagiciansPanelStrip> = {
  render: (args) => ({
    components: { MagiciansPanelStrip },
    setup: () => ({ args }),
    template: '<MagiciansPanelStrip v-bind="args" class="h-80 w-(--windowing-row)" />',
  }),
  args: {
    label: 'Secondary Side Bar',
    says: 'Brings back the Secondary Side Bar',
    upright: true,
    tabs: [
      { id: 'details', title: 'Inspector' },
      { id: 'history', title: 'History' },
      { id: 'compile', title: 'Compile' },
    ],
  },
};

/** The last group open in the window: its collapse button stays, disabled, and says why. */
export const LastOpen: StoryObj<typeof MagiciansPanelTabs> = {
  args: {
    label: 'Editor',
    active: 'page',
    canCollapse: false,
    tabs: [{ id: 'page', title: 'Page' }],
  },
};

/** A tab carried away: the tab dims while the drop shows where it lands. */
export const Carried: StoryObj<typeof MagiciansPanelTabs> = {
  args: {
    label: 'Inspector',
    active: 'details',
    carried: 'history',
    canCollapse: true,
    tabs: [
      { id: 'details', title: 'Inspector' },
      { id: 'history', title: 'History' },
    ],
  },
};

/** A tab that stays in the window: its Move into New Window stays, disabled, and says why. */
export const PopOutRefused: StoryObj<typeof MagiciansPanelControls> = {
  render: (args) => ({
    components: { MagiciansPanelControls },
    setup: () => ({ args }),
    template: '<MagiciansPanelControls v-bind="args" />',
  }),
  args: {
    name: 'Settings',
    canPopOut: true,
    reason: 'Settings stays in the project window.',
  },
};

/** A tab carried outside the window, where the app gives it a window of its own. */
export const DropLeaving: StoryObj<typeof MagiciansPanelDrop> = {
  render: (args) => ({
    components: { MagiciansPanelDrop },
    setup: () => ({ args }),
    template: '<MagiciansPanelDrop v-bind="args" />',
  }),
  args: {
    picture: {
      rect: undefined,
      marker: undefined,
      says: 'Opens in a window of its own',
      title: 'History',
      pointer: { x: 40, y: 40 },
    },
  },
};
