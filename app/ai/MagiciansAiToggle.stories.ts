import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansAiToggle from '../app/components/MagiciansAiToggle.vue';

const meta: Meta<typeof MagiciansAiToggle> = {
  title: 'Shell/MagiciansAiToggle',
  component: MagiciansAiToggle,
};
export default meta;

type Story = StoryObj<typeof MagiciansAiToggle>;

export const On: Story = { args: { state: 'on' } };
export const Off: Story = { args: { state: 'off' } };
export const TurningOff: Story = { args: { state: 'turning-off' } };
export const TurningOn: Story = { args: { state: 'turning-on' } };
export const Broken: Story = {
  args: { state: 'broken', note: 'Ai@Home is broken: its page in the Launcher says why.' },
};
export const Loading: Story = {
  args: { state: 'loading', unavailable: 'The Launcher has not been read yet.' },
};
export const Unavailable: Story = {
  args: { state: 'on', unavailable: 'Only an install admin can turn AI off.' },
};
export const UnavailableOff: Story = {
  args: { state: 'off', unavailable: 'Only an install admin can turn AI on.' },
};
export const Hidden: Story = { args: { state: 'on', hidden: true } };
