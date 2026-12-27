import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import MagiciansStepper from './MagiciansStepper.vue';
import { otherWindow } from '../../test/other-window.ts';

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

describe('a row of steps with their names beside them', () => {
  /** The row's width, and each step's place in it, as a browser lays a narrow row out. */
  let row = 200;
  const STEP = 100;
  /** The width of a step with no title in sight. */
  const CIRCLE = 20;
  let resized: () => void;
  const scrolled = vi.fn<HTMLElement['scrollTo']>();
  const observed = vi.fn<(row: Element) => void>();
  beforeEach(() => {
    row = 200;
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => row);
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      const widths = [...this.children].map((step) =>
        step.querySelector('.sr-only') === null ? STEP : CIRCLE,
      );
      return Math.max(
        row,
        widths.reduce((sum, width) => sum + width, 0),
      );
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.tagName === 'OL' ? row : STEP;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return Array.from(this.parentElement!.children).indexOf(this) * STEP;
    });
    vi.spyOn(HTMLElement.prototype, 'scrollTo').mockImplementation(scrolled);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(heard: () => void) {
          resized = heard;
        }
        observe(target: Element) {
          observed(target);
        }
        disconnect() {}
      },
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    scrolled.mockClear();
    observed.mockClear();
  });

  it('scrolls the step that shows into sight', async () => {
    const page = await mountSuspended(MagiciansStepper, {
      props: { steps, modelValue: -1, inline: true },
    });
    expect(page.find('ol').classes()).toEqual(
      expect.arrayContaining(['overflow-x-auto', 'motion-safe:scroll-smooth']),
    );
    expect(page.findAll('li').every((step) => step.classes('shrink-0'))).toBe(true);
    expect(page.findAll('button').some((step) => step.classes('flex-col'))).toBe(false);
    expect(page.find('.wrap-break-word').exists()).toBe(false);
    expect(scrolled).not.toHaveBeenCalled();
    await page.setProps({ modelValue: 2 });
    expect(scrolled).toHaveBeenLastCalledWith({ left: 150 });
    row = 120;
    resized();
    await flushPromises();
    expect(scrolled).toHaveBeenLastCalledWith({ left: 190 });
    page.unmount();
  });

  it('goes by its size in the window that shows it', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    onTestFinished(() => void vi.useRealTimers());
    const other = otherWindow();
    const page = await mountSuspended(MagiciansStepper, {
      props: { steps, modelValue: 2, inline: true },
      attachTo: other.page.body,
    });
    await flushPromises();
    expect(observed).not.toHaveBeenCalled();
    expect(other.watched()).toEqual([page.find('ol').element]);
    row = 120;
    await other.sizes();
    await flushPromises();
    expect(scrolled).toHaveBeenLastCalledWith({ left: 190 });
    page.unmount();
    expect(other.watched()).toEqual([]);
  });

  it('shows the circles alone where the names do not fit, but for the step that shows', async () => {
    const page = await mountSuspended(MagiciansStepper, {
      props: { steps, modelValue: 1, inline: true },
    });
    const inSight = () =>
      page
        .findAll('button')
        .flatMap((step) => (step.find('.sr-only').exists() ? [] : [step.text()]));
    resized();
    await flushPromises();
    expect(inSight()).toEqual(['2Two']);
    // Each step keeps its name for a screen reader, and its tooltip.
    expect(page.findAll('button').map((step) => [step.text(), step.attributes('title')])).toEqual([
      ['1One', 'Goes to One'],
      ['2Two', 'Goes to Two'],
      ['3Three', 'Goes to Three'],
    ]);
    await page.setProps({ modelValue: 2 });
    expect(inSight()).toEqual(['3Three']);
    row = 300;
    resized();
    await flushPromises();
    expect(inSight()).toEqual(['1One', '2Two', '3Three']);
    row = 200;
    await page.setProps({ steps: [...steps] });
    await flushPromises();
    expect(inSight()).toEqual(['3Three']);
    page.unmount();
  });

  it('measures nothing once it has gone', async () => {
    const page = await mountSuspended(MagiciansStepper, {
      props: { steps, modelValue: 1, inline: true },
    });
    resized();
    page.unmount();
    await flushPromises();
    expect(scrolled).not.toHaveBeenCalled();
  });

  it('draws one line from each name to the next step, filled up to the step that shows', async () => {
    const page = await mountSuspended(MagiciansStepper, {
      props: { steps: coloured, modelValue: 1, inline: true },
    });
    const lines = page.findAll('[data-step-line]');
    expect(lines.map((line) => line.classes('step-line-whole'))).toEqual([true, false]);
    expect(page.find('[data-step-line-on], [data-step-line-in]').exists()).toBe(false);
    page.unmount();
  });

  it('draws the line in two halves under names, each to the edge between two steps', async () => {
    const page = await mountSuspended(MagiciansStepper, {
      props: { steps: coloured, modelValue: 1 },
    });
    const has = (name: string) => page.findAll('li').map((step) => step.find(name).exists());
    expect(has('[data-step-line-on]')).toEqual([true, true, false]);
    expect(has('[data-step-line-in]')).toEqual([false, true, true]);
    page.unmount();
  });

  it('shares the width out, and scrolls and watches nothing without it', async () => {
    const page = await mountSuspended(MagiciansStepper, { props: { steps, modelValue: 1 } });
    await page.setProps({ modelValue: 2 });
    expect(page.findAll('li').every((step) => step.classes('min-w-0'))).toBe(true);
    expect(scrolled).not.toHaveBeenCalled();
    expect(observed).not.toHaveBeenCalled();
    page.unmount();
  });
});
