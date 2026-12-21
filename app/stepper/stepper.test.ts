import { mountSuspended } from '@nuxt/test-utils/runtime';
import { expect, it } from 'vitest';
import MagiciansStepper from './MagiciansStepper.vue';

const steps = ['One', 'Two', 'Three'].map((title) => ({ title, says: `Goes to ${title}` }));
const coloured = steps.map((step, at) => ({ ...step, colour: ['red', 'green', 'blue'][at] }));

it('asks for the step pressed, the one that shows too', async () => {
  const page = await mountSuspended(MagiciansStepper, { props: { steps, modelValue: 1 } });
  const buttons = page.findAll('button');
  await buttons[2]!.trigger('click');
  await buttons[1]!.trigger('click');
  expect(page.emitted('update:modelValue')).toEqual([[2], [1]]);
  expect(buttons.map((button) => button.attributes('aria-current'))).toEqual([
    undefined,
    'step',
    undefined,
  ]);
});

it('fills the circle of each step up to the one that shows, in its own colour', async () => {
  const page = await mountSuspended(MagiciansStepper, {
    props: { steps: coloured, modelValue: 1 },
  });
  const has = (name: string) =>
    page.findAll('li').map((step) => step.find(`button .${name}`).exists());
  expect(has('step-filled')).toEqual([true, true, false]);
  expect(has('step-shown')).toEqual([false, true, false]);
  expect(has('step-ahead')).toEqual([false, false, true]);
  const lines = page.findAll('li').map((step) => step.find('.step-line').exists());
  expect(lines).toEqual([true, false, false]);
  expect(page.findAll('li')[2]!.attributes('style')).toContain('blue');
});

it('shows a step’s icon in place of its number, and marks no step at -1', async () => {
  const page = await mountSuspended(MagiciansStepper, {
    props: { steps: [{ ...steps[0]!, icon: 'i-lucide-folder' }, steps[1]!], modelValue: -1 },
  });
  expect(page.findAll('button').map((button) => button.text())).toEqual(['One', '2Two']);
  expect(page.find('[aria-current]').exists()).toBe(false);
});
