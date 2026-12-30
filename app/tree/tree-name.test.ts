import { mountSuspended } from '@nuxt/test-utils/runtime';
import { expect, it, vi } from 'vitest';
import MagiciansTreeName from './MagiciansTreeName.vue';

it('is the button of a row that only a click presses, with room round its text unless it is dense', async () => {
  const chose = vi.fn<() => void>();
  const name = await mountSuspended(MagiciansTreeName, {
    props: { says: 'Guide' },
    attrs: { onClick: chose, 'data-opens': 'guide' },
    slots: { default: () => 'Guide' },
  });
  const button = name.get('button');
  expect(button.attributes()).toMatchObject({
    title: 'Guide',
    tabindex: '-1',
    'aria-hidden': 'true',
    'data-opens': 'guide',
  });
  expect(button.classes()).toContain('py-1');
  await button.trigger('click');
  expect(chose).toHaveBeenCalledOnce();
  await name.setProps({ dense: true });
  expect(button.classes()).not.toContain('py-1');
  name.unmount();
});
