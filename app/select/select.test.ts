import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import MagiciansSelect from './MagiciansSelect.vue';
import USelect from '@nuxt/ui/components/Select.vue';
import { mountInApp } from '../../test/in-app.ts';

const DRAFT = "The Draft always compiles, so it can't also be front matter.";
const LICENCE = 'This folder is in the Draft, so its items compile here as front matter.';
const ITEMS = [
  { label: 'None', value: 'none' },
  { label: 'Draft', value: 'draft', unavailable: DRAFT, note: 'never shown' },
  { label: 'Licence', value: 'licence', note: LICENCE },
  { label: 'Front', value: 'front' },
];

/** A select whose value and items are kept, as a page keeps them. */
const chosen = ref<string | undefined>('none');
const items = ref(ITEMS);
const size = ref<(typeof SIZES)[number]>();
const Held = defineComponent({
  setup: () => () =>
    h(MagiciansSelect, {
      items: items.value,
      modelValue: chosen.value,
      title: 'Front matter',
      size: size.value,
      'onUpdate:modelValue': (value: string | undefined) => (chosen.value = value),
    }),
});

/** Every size Nuxt UI's select comes in. */
const SIZES = ['xs', 'sm', 'md', 'lg', 'xl'] as const;

const trigger = () => document.body.querySelector<HTMLElement>('[role=combobox]')!;
/** The classes of the value the closed select shows. */
const valueLook = () => trigger().querySelector('[data-slot=value]')!.classList;
const row = (label: string) =>
  [...document.body.querySelectorAll<HTMLElement>('[role=option]')].find(
    (shown) => shown.querySelector('[data-slot=itemLabel]')?.textContent === label,
  )!;

/**
 * The room Nuxt UI leaves before a select's text for leading content, at a size: the class its own
 * select takes with a leading icon.
 */
async function leadingRoom(shown: (typeof SIZES)[number]) {
  const reference = await mountInApp(USelect, {
    props: { items: ['One'], modelValue: 'One', size: shown, leadingIcon: 'i-lucide-tag' },
  });
  const room = [...trigger().classList].find((name) => name.startsWith('ps-'));
  reference.unmount();
  return room;
}

/** Runs the select's own timers, which each test fakes, and the work they start. */
async function runTimers() {
  await vi.runAllTimersAsync();
}
/** Fakes the timers once the component is mounted, as the mount runs on real ones. */
function fakeTimers() {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
}
afterEach(() => {
  vi.useRealTimers();
});

async function key(target: HTMLElement, name: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
  await runTimers();
}

/** Opens the select by keyboard, on the chosen row. */
async function opened() {
  const page = await mountInApp(Held);
  fakeTimers();
  trigger().focus();
  await key(trigger(), 'Enter');
  return page;
}

describe('MagiciansSelect', () => {
  afterEach(() => {
    chosen.value = 'none';
    items.value = ITEMS;
    size.value = undefined;
  });

  it("reaches an unavailable row by the arrow keys, its reason only the select's tooltip and its description", async () => {
    const page = await opened();
    expect(document.activeElement).toBe(row('None'));
    await key(row('None'), 'ArrowDown');
    const draft = row('Draft');
    expect(document.activeElement).toBe(draft);
    expect(draft.getAttribute('aria-disabled')).toBe('true');
    expect(draft.hasAttribute('data-disabled')).toBe(false);
    expect(draft.hasAttribute('title')).toBe(false);
    expect(draft.getAttribute('aria-description')).toBe(DRAFT);
    expect(draft.textContent).toBe('Draft');
    expect(draft.querySelector('[data-slot=itemDescription]')).toBeNull();
    expect(trigger().getAttribute('title')).toBe(`Front matter\nDraft: ${DRAFT}`);
    expect(draft.hasAttribute('aria-describedby')).toBe(false);
    const front = row('Front');
    expect(front.textContent).toBe('Front');
    expect(front.hasAttribute('aria-disabled')).toBe(false);
    expect(front.hasAttribute('aria-describedby')).toBe(false);
    page.unmount();
  });

  it('opens a list as wide as its longest row, and no narrower than itself', async () => {
    const page = await opened();
    const { classList } = document.body.querySelector('[data-slot=content]')!;
    expect(classList).toContain('w-auto');
    expect(classList).toContain('min-w-(--reka-select-trigger-width)');
    expect([...classList].filter((name) => name.startsWith('w-'))).toEqual(['w-auto']);
    page.unmount();
  });

  it('marks a row no longer unavailable, or described, as the items change while open', async () => {
    const page = await opened();
    const draft = row('Draft');
    items.value = ITEMS.map(({ label, value }) => ({ label, value }));
    await runTimers();
    expect(row('Draft')).toBe(draft);
    expect(draft.hasAttribute('aria-disabled')).toBe(false);
    expect(draft.hasAttribute('aria-description')).toBe(false);
    expect(draft.hasAttribute('title')).toBe(false);
    expect(draft.hasAttribute('aria-describedby')).toBe(false);
    expect(row('Licence').hasAttribute('aria-describedby')).toBe(false);
    expect(trigger().getAttribute('title')).toBe('Front matter');
    page.unmount();
  });

  it('stays dimmed when highlighted, over the highlighted text', async () => {
    const page = await opened();
    await key(row('None'), 'ArrowDown');
    const draft = row('Draft');
    expect(draft.hasAttribute('data-highlighted')).toBe(true);
    expect(draft.classList).toContain('text-dimmed');
    expect(draft.classList).toContain('data-highlighted:text-dimmed!');
    expect(draft.classList).not.toContain('text-default');
    expect(row('Front').classList).not.toContain('text-dimmed');
    page.unmount();
  });

  it('stays open and keeps its value when an unavailable row is chosen', async () => {
    const page = await opened();
    await key(row('None'), 'ArrowDown');
    await key(row('Draft'), 'Enter');
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(row('Draft')).toBeDefined();
    expect(chosen.value).toBe('none');
    expect(trigger().textContent).toContain('None');
    page.unmount();
  });

  it('describes a row by its note, undimmed, and chooses it', async () => {
    const page = await opened();
    await key(row('None'), 'ArrowDown');
    await key(row('Draft'), 'ArrowDown');
    const licence = row('Licence');
    expect(document.activeElement).toBe(licence);
    const described = document.getElementById(licence.getAttribute('aria-describedby')!);
    expect(described?.textContent?.trim()).toBe(LICENCE);
    expect(licence.hasAttribute('aria-disabled')).toBe(false);
    expect(licence.classList).not.toContain('text-dimmed');
    await key(licence, 'Enter');
    expect(chosen.value).toBe('licence');
    expect(trigger().textContent).toContain('Licence');
    page.unmount();
  });

  it('shows a dimmed row in grey italic, in the list and as the value chosen', async () => {
    items.value = ITEMS.map((item) => (item.value === 'none' ? { ...item, dimmed: true } : item));
    const page = await opened();
    expect(row('None').classList).toContain('italic');
    expect(row('Front').classList).not.toContain('italic');
    expect(valueLook()).toContain('italic');
    await key(row('None'), 'End');
    await key(row('Front'), 'Enter');
    expect(valueLook()).not.toContain('italic');
    page.unmount();
  });

  it('shows a colour dot before a row with a swatch, and before the value chosen, its label still its name', async () => {
    items.value = ITEMS.map((item) =>
      item.value === 'front' ? { ...item, swatch: '#fdb3bb' } : item,
    );
    const page = await opened();
    const dot = row('Front').querySelector<HTMLElement>('[data-swatch]')!;
    expect(dot.style.background).toBe('#fdb3bb');
    expect(dot.getAttribute('aria-hidden')).toBe('true');
    expect(dot.textContent).toBe('');
    expect(row('Front').textContent).toBe('Front');
    expect(row('None').querySelector('[data-swatch]')).toBeNull();
    expect(trigger().querySelector('[data-swatch]')).toBeNull();
    await key(row('None'), 'End');
    await key(row('Front'), 'Enter');
    const shown = trigger().querySelector<HTMLElement>('[data-swatch]')!;
    expect(shown.style.background).toBe('#fdb3bb');
    expect(shown.getAttribute('aria-hidden')).toBe('true');
    expect(trigger().textContent).toContain('Front');
    page.unmount();
  });

  it.each(SIZES)(
    'leaves room before the label for the dot of a row chosen after it opens, at size %s',
    async (shown) => {
      const room = await leadingRoom(shown);
      size.value = shown;
      items.value = ITEMS.map((item) =>
        item.value === 'front' ? { ...item, swatch: '#fdb3bb' } : item,
      );
      const page = await opened();
      await key(row('None'), 'End');
      await key(row('Front'), 'Enter');
      expect(trigger().classList).toContain(room);
      expect(trigger().querySelector('[data-slot=leading] [data-swatch]')).not.toBeNull();
      expect(trigger().querySelector('[data-slot=value]')!.textContent).toBe('Front');
      page.unmount();
    },
  );

  it('leaves room for a dot once the items it has gain a swatch', async () => {
    const room = await leadingRoom('md');
    const page = await mountInApp(Held);
    fakeTimers();
    expect(trigger().querySelector('[data-slot=leading]')).toBeNull();
    items.value = ITEMS.map((item) =>
      item.value === 'none' ? { ...item, swatch: '#fdb3bb' } : item,
    );
    await runTimers();
    expect(trigger().classList).toContain(room);
    expect(trigger().querySelector('[data-slot=leading] [data-swatch]')).not.toBeNull();
    page.unmount();
  });

  it('chooses an available row, and keeps its title, with why a row is unavailable, when closed', async () => {
    const page = await opened();
    await key(row('None'), 'End');
    await key(row('Front'), 'Enter');
    expect(chosen.value).toBe('front');
    expect(trigger().textContent).toContain('Front');
    expect(trigger().title).toBe(`Front matter\nDraft: ${DRAFT}`);
    page.unmount();
  });

  it('has no tooltip when it is given none and every choice can be chosen', async () => {
    const page = await mountInApp(MagiciansSelect, {
      props: { items: [ITEMS[0], ITEMS[3]], modelValue: 'none' },
    });
    fakeTimers();
    expect(trigger().hasAttribute('title')).toBe(false);
    page.unmount();
  });
});
