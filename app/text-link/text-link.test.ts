import { mountSuspended } from '@nuxt/test-utils/runtime';
import { expect, it, vi } from 'vitest';
import MagiciansTextLink from './MagiciansTextLink.vue';

it('is a button in the text, which says what a click does', async () => {
  const open = vi.fn<() => void>();
  const link = await mountSuspended(MagiciansTextLink, {
    props: { says: 'Opens Install' },
    attrs: { onClick: open, 'data-opens': 'install' },
    slots: { default: () => 'Install' },
  });
  const button = link.get('button');
  expect(button.text()).toBe('Install');
  expect(button.attributes()).toMatchObject({
    title: 'Opens Install',
    type: 'button',
    'data-opens': 'install',
  });
  expect(button.classes()).toContain('underline');
  await button.trigger('click');
  expect(open).toHaveBeenCalledOnce();
  link.unmount();
});
