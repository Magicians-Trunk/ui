import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansAppLinks from './MagiciansAppLinks.vue';

const meta: Meta<typeof MagiciansAppLinks> = {
  title: 'Dashboard frame/MagiciansAppLinks',
  component: MagiciansAppLinks,
};
export default meta;

export const Main: StoryObj<typeof MagiciansAppLinks> = {
  args: {
    links: [
      { title: 'authentik', url: 'https://auth.example.test/if/admin/' },
      { title: 'OpenBao', url: 'https://openbao.example.test/ui/' },
    ],
  },
};
