import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { onUnmounted } from 'vue';
import MagiciansCatalogCard from '../app/components/MagiciansCatalogCard.vue';
import MagiciansServiceCard from '../app/components/MagiciansServiceCard.vue';
import { levelAttribute } from '../app/utils/levels.ts';

const meta: Meta<typeof MagiciansServiceCard> = {
  title: 'Launcher/MagiciansServiceCard',
  component: MagiciansServiceCard,
};
export default meta;

export const Running: StoryObj<typeof MagiciansServiceCard> = {
  args: {
    service: {
      name: 'Jellyfin',
      project: 'Home',
      state: 'running',
      cpu: 'high',
      memory: 'medium',
      description: 'Media server',
      icon: 'i-lucide-film',
      dashboard: 'https://jf.example.test/',
      links: [{ title: 'Jellyfin admin', url: 'https://jf.example.test/web/#/dashboard' }],
    },
  },
};

/** The Professional presentation, which Working mirrors: what runs the SERVICE, and its uptime. */
export const RunningProfessional: StoryObj<typeof MagiciansServiceCard> = {
  decorators: [
    () => ({
      setup() {
        document.documentElement.setAttribute(levelAttribute, 'professional');
        onUnmounted(() => document.documentElement.removeAttribute(levelAttribute));
      },
      template: '<story />',
    }),
  ],
  args: {
    service: {
      ...Running.args!.service!,
      images: ['jellyfin/jellyfin:10.10'],
      ports: [8096],
      containers: ['jellyfin'],
      runningSince: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    },
  },
};

export const Broken: StoryObj<typeof MagiciansServiceCard> = {
  args: { service: { name: 'Sonarr', project: 'Home', state: 'broken' } },
};

export const Stopped: StoryObj<typeof MagiciansServiceCard> = {
  args: { service: { name: 'Worker', project: 'Work', state: 'stopped' } },
};

type Catalog = StoryObj<typeof MagiciansCatalogCard>;
const catalog = {
  name: 'Ai@Home',
  description: 'Host your own models.',
  version: '0.1.0',
  icon: 'i-lucide-brain',
};

export const CatalogAvailable: Catalog = {
  render: (args) => ({
    components: { MagiciansCatalogCard },
    setup: () => ({ args }),
    template: '<MagiciansCatalogCard v-bind="args" />',
  }),
  args: { ...catalog, status: 'available' },
};

export const CatalogInstalled: Catalog = {
  render: CatalogAvailable.render,
  args: { ...catalog, status: 'installed' },
};
