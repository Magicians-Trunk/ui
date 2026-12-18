import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansAppLinks from '../app/components/MagiciansAppLinks.vue';

const meta: Meta<typeof MagiciansAppLinks> = {
  title: 'Shell/MagiciansAppLinks',
  component: MagiciansAppLinks,
};
export default meta;

export const Apps: StoryObj<typeof MagiciansAppLinks> = {
  args: {
    links: [
      { title: 'authentik', url: 'https://auth.example.test/if/admin/' },
      { title: 'OpenBao', url: 'https://openbao.example.test/ui/' },
    ],
  },
};
