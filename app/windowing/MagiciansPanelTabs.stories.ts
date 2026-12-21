import type { Meta, StoryObj } from '@storybook-vue/nuxt';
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
      { id: 'slow', title: 'Loading', closable: true, loading: true },
    ],
  },
};
