import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MagiciansConfirm from '../app/components/MagiciansConfirm.vue';

const props = {
  label: 'Remove',
  title: 'Remove The Garden?',
  confirm: 'Remove it',
  name: 'Remove',
  doing: 'Removing...',
};
const facts = { default: () => 'These go: SERVICEs: notes' };
const mount = (extra: Record<string, unknown> = {}) =>
  mountSuspended(MagiciansConfirm, {
    props: { ...props, ...extra },
    slots: facts,
    attachTo: document.body,
  });

const button = (label: string) =>
  [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
async function click(label: string) {
  button(label)?.click();
  await flushPromises();
}
const dialog = () => document.body.querySelector('[role="dialog"]')?.textContent ?? '';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('MagiciansConfirm', () => {
  it('says what it will do first, and does it only when the person says so', async () => {
    const confirm = await mount();
    expect(button('Remove')?.title).toBe('Remove The Garden?');
    await click('Remove');
    expect(dialog()).toContain('These go: SERVICEs: notes');
    await click('Not now');
    expect(dialog()).toBe('');
    await click('Remove');
    expect(dialog()).toContain('These go');
    document.body.querySelector<HTMLButtonElement>('[role="dialog"] [aria-label="Close"]')?.click();
    await flushPromises();
    expect(dialog()).toBe('');
    expect(confirm.emitted('confirm')).toBeUndefined();
    await click('Remove');
    expect(button('Remove it')).toBeDefined();
    await click('Remove it');
    expect(confirm.emitted('confirm')).toHaveLength(1);
    expect(dialog()).toBe('');
  });

  it('says what it is doing while it runs, and waits while anything else runs', async () => {
    const mine = await mount({ busy: 'Remove' });
    const running = button('Removing...');
    expect(running?.getAttribute('aria-disabled')).toBe('true');
    expect(running?.title).toBe('Removing...');
    mine.unmount();
    await mount({ busy: 'Stop' });
    expect(button('Remove')?.getAttribute('aria-disabled')).toBe('true');
    expect(button('Remove')?.title).toBe('Stop is running');
    await click('Remove');
    expect(dialog()).toBe('');
  });

  it('is red when it deletes, and its confirm button too', async () => {
    await mount({ color: 'error' });
    expect(button('Remove')?.className).toContain('text-error');
    await click('Remove');
    expect(button('Remove it')?.className).toContain('bg-error');
  });

  it('is in its colour when it does the main thing, and its confirm button too', async () => {
    await mount({ color: 'primary' });
    expect(button('Remove')?.className).toContain('text-primary');
    await click('Remove');
    expect(button('Remove it')?.className).toContain('bg-primary');
  });

  it("says why it can't be done yet, and opens nothing", async () => {
    await mount({ reason: 'Only an install admin can remove a PROJECT.' });
    expect(button('Remove')?.getAttribute('aria-disabled')).toBe('true');
    expect(button('Remove')?.title).toBe('Only an install admin can remove a PROJECT.');
    await click('Remove');
    expect(dialog()).toBe('');
  });

  it('reads what it shows before showing it, and confirms nothing while it reads', async () => {
    const { promise: read, resolve: done } = Promise.withResolvers<void>();
    const confirm = await mount({ prepare: () => read });
    await click('Remove');
    expect(button('Remove it')).toBeDefined();
    expect(dialog()).not.toContain('These go');
    expect(button('Remove it')?.getAttribute('aria-disabled')).toBe('true');
    await click('Remove it');
    expect(confirm.emitted('confirm')).toBeUndefined();
    done();
    await flushPromises();
    expect(dialog()).toContain('These go: SERVICEs: notes');
    expect(button('Remove it')?.getAttribute('aria-disabled')).toBeNull();
  });

  it('reopened while it reads, waits for that read and starts no other', async () => {
    const { promise: read, resolve: done } = Promise.withResolvers<void>();
    const prepare = vi.fn<() => Promise<void>>(() => read);
    await mount({ prepare });
    await click('Remove');
    await click('Not now');
    await click('Remove');
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(button('Remove it')?.getAttribute('aria-disabled')).toBe('true');
    done();
    await flushPromises();
    expect(dialog()).toContain('These go: SERVICEs: notes');
  });

  it.each([
    [{ data: { message: 'No such PROJECT' } }, 'No such PROJECT'],
    [{ data: 'The SERVICE is restarting' }, 'The SERVICE is restarting'],
    [new Error('The SERVICE is not answering'), 'The SERVICE is not answering'],
    ['refused', 'refused'],
  ])('says why it could not read what it shows (%o), and confirms nothing', async (thrown, why) => {
    const confirm = await mount({ prepare: () => Promise.reject(thrown) });
    await click('Remove');
    expect(dialog()).toContain(why);
    expect(dialog()).not.toContain('These go');
    expect(button('Remove it')?.title).toBe(why);
    await click('Remove it');
    expect(confirm.emitted('confirm')).toBeUndefined();
  });

  it("says why it can't be confirmed", async () => {
    const confirm = await mount({ blocked: 'There is no snapshot yet' });
    await click('Remove');
    expect(button('Remove it')).toBeDefined();
    expect(button('Remove it')?.getAttribute('aria-disabled')).toBe('true');
    expect(button('Remove it')?.title).toBe('There is no snapshot yet');
    await click('Remove it');
    expect(confirm.emitted('confirm')).toBeUndefined();
  });
});
