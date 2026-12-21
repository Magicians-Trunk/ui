import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansServiceList from './MagiciansServiceList.vue';

const meta: Meta<typeof MagiciansServiceList> = {
  title: 'Cards/MagiciansServiceList',
  component: MagiciansServiceList,
};
export default meta;

export const Main: StoryObj<typeof MagiciansServiceList> = {
  args: {
    services: [
      { name: 'Jellyfin', project: 'Home', state: 'running', cpu: 'high', memory: 'medium' },
      { name: 'Sonarr', project: 'Home', state: 'broken' },
      { name: 'Ai@Home', project: 'Work', state: 'running', cpu: 'low', memory: 'high' },
      { name: 'Backups', project: 'Work', state: 'stopped' },
    ],
    projects: [
      { name: 'Home', title: 'Home' },
      { name: 'Work', title: 'Work' },
      { name: 'Garden', title: 'The Garden' },
    ],
    loading: false,
  },
};
