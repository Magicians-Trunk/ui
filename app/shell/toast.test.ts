import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent } from 'vue';
import { mountInApp } from '../../test/in-app.ts';
import { useToast } from '@nuxt/ui/composables';

const WORDS = 'First could not be saved: the disk is full.';

/** A page that shows a toast, as any app's does when it has something to say. */
const Saying = defineComponent({
  setup() {
    useToast().add({ title: WORDS });
    return () => null;
  },
});

const shown = () =>
  [...document.body.querySelectorAll<HTMLElement>('[data-state=open]')].find((each) =>
    each.textContent?.includes(WORDS),
  );

/** A drag across the toast's words with the mouse, as a person who chooses them to copy does. */
function drag(over: HTMLElement) {
  const at = (type: string, clientX: number) =>
    over.dispatchEvent(
      new PointerEvent(type, { bubbles: true, button: 0, clientX, clientY: 0, pointerId: 1 }),
    );
  at('pointerdown', 0);
  for (const x of [5, 40, 120]) {
    at('pointermove', x);
  }
  at('pointerup', 120);
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('a toast', () => {
  it('lets its words be chosen and copied, like any other message, and stays while they are', async () => {
    const page = await mountInApp(Saying);
    await flushPromises();
    const toast = shown()!;
    expect(toast.style.userSelect).not.toBe('none');
    drag(toast);
    await flushPromises();
    expect(shown()).toBe(toast);
    page.unmount();
  });

  it('has a close button whose tooltip says what it does', async () => {
    const page = await mountInApp(Saying);
    await flushPromises();
    const close = shown()!.querySelector<HTMLButtonElement>('[data-slot=close]')!;
    expect(close.title).toBe('Closes this message');
    page.unmount();
  });
});
