import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { levelAttribute } from '../levels/levels.ts';
import type { ServiceInfo } from './launcher.ts';
import MagiciansServiceCard from './MagiciansServiceCard.vue';

const meta: Meta<typeof MagiciansServiceCard> = {
  title: 'Cards/MagiciansServiceCard',
  component: MagiciansServiceCard,
};
export default meta;

const jellyfin: ServiceInfo = {
  name: 'Jellyfin',
  project: 'Home',
  state: 'running',
  cpu: 'high',
  memory: 'medium',
  description: 'Media server',
  icon: 'i-lucide-film',
  dashboard: 'https://jf.example.test/',
  links: [{ title: 'Jellyfin admin', url: 'https://jf.example.test/web/#/dashboard' }],
};

export const Main: StoryObj<typeof MagiciansServiceCard> = { args: { service: jellyfin } };

/** A SERVICE that provides a widget, whose link leads to a page of its own. */
export const WithWidget: StoryObj<typeof MagiciansServiceCard> = {
  args: {
    service: {
      ...jellyfin,
      widget: {
        id: 'plays',
        title: 'Plays today',
        link: 'https://jf.example.test/web/#/plays',
        kind: 'stat',
        data: { value: 7, label: 'since midnight' },
      },
    },
  },
};

/** The Professional presentation, which Working mirrors: what runs the SERVICE, and its uptime. */
export const Professional: StoryObj<typeof MagiciansServiceCard> = {
  decorators: [
    () => ({
      setup() {
        document.documentElement.setAttribute(levelAttribute, 'professional');
      },
      template: '<story />',
    }),
  ],
  args: {
    service: {
      ...jellyfin,
      images: ['jellyfin/jellyfin:10.10'],
      ports: [8096],
      containers: ['jellyfin'],
      runningSince: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    },
  },
};
