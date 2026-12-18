import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansPageHeader from './MagiciansPageHeader.vue';

describe('MagiciansPageHeader', () => {
  it('renders title, optional description and slots', async () => {
    const header = await mountSuspended(MagiciansPageHeader, {
      props: { title: 'Registry', description: 'All services' },
      slots: { meta: () => 'meta-slot', actions: () => 'action-slot' },
    });
    expect(header.find('h2').text()).toBe('Registry');
    expect(header.text()).toContain('All services');
    expect(header.text()).toContain('meta-slot');
    expect(header.text()).toContain('action-slot');
  });

  it('omits the description and the actions when not given', async () => {
    const header = await mountSuspended(MagiciansPageHeader, { props: { title: 'Bare' } });
    expect(header.find('p').exists()).toBe(false);
    expect(header.findAll('header > div')).toHaveLength(1);
  });
});
