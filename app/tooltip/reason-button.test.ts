import { describe, expect, it, vi } from 'vitest';
import MagiciansReasonButton from './MagiciansReasonButton.vue';
import { mountInApp } from '../../test/in-app.ts';

const shown = () => document.body.querySelector('button')!;

describe('MagiciansReasonButton', () => {
  it('with a reason, is unavailable, says why in its title, and emits no click', async () => {
    const clicked = vi.fn<() => void>();
    const wrapper = await mountInApp(MagiciansReasonButton, {
      props: { label: 'Add it', reason: 'Fill in the fields above first', onClick: clicked },
    });
    const button = shown();
    expect(button.textContent).toContain('Add it');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.disabled).toBe(false);
    expect(button.title).toBe('Fill in the fields above first');
    button.click();
    expect(clicked).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('without one, says in its title what it does', async () => {
    const wrapper = await mountInApp(MagiciansReasonButton, {
      props: { label: 'Add it', says: 'Adds the note to your list' },
    });
    expect(shown().title).toBe('Adds the note to your list');
    wrapper.unmount();
  });

  it('says why over what it does while it has a reason', async () => {
    const wrapper = await mountInApp(MagiciansReasonButton, {
      props: { label: 'Add it', says: 'Adds the note to your list', reason: 'Not signed in' },
    });
    expect(shown().title).toBe('Not signed in');
    wrapper.unmount();
  });

  it('without one, is a plain button that clicks', async () => {
    const clicked = vi.fn<() => void>();
    const wrapper = await mountInApp(MagiciansReasonButton, {
      props: { label: 'Add it', onClick: clicked },
    });
    const button = shown();
    expect(button.hasAttribute('aria-disabled')).toBe(false);
    expect(button.hasAttribute('title')).toBe(false);
    button.click();
    expect(clicked).toHaveBeenCalledOnce();
    wrapper.unmount();
  });

  it.each(['ghost', 'link', 'outline', 'soft', 'subtle'])(
    'as a %s icon button with a reason, greys its icon out at full strength',
    async (variant) => {
      const wrapper = await mountInApp(MagiciansReasonButton, {
        props: { icon: 'i-lucide-trash-2', variant, reason: 'Choose a document first' },
      });
      const looks = shown().classList;
      expect(looks).toContain('aria-disabled:text-(--ui-icon-disabled)');
      expect(looks).toContain('aria-disabled:opacity-100');
      expect(looks).toContain('aria-disabled:[--disabled-opacity:1]');
      expect(looks).not.toContain('aria-disabled:opacity-75');
      wrapper.unmount();
    },
  );

  it('as a filled icon button with a reason, goes grey', async () => {
    const wrapper = await mountInApp(MagiciansReasonButton, {
      props: { icon: 'i-lucide-trash-2', color: 'neutral', reason: 'Choose a document first' },
    });
    const looks = shown().classList;
    expect(looks).toContain('aria-disabled:bg-accented');
    expect(looks).toContain('aria-disabled:text-muted');
    expect(looks).not.toContain('aria-disabled:bg-inverted');
    wrapper.unmount();
  });

  it('with a label, keeps the disabled look of a button with text', async () => {
    const wrapper = await mountInApp(MagiciansReasonButton, {
      props: { label: 'Add it', variant: 'ghost', reason: 'Fill in the fields above first' },
    });
    const looks = shown().classList;
    expect(looks).toContain('aria-disabled:opacity-75');
    expect(looks).not.toContain('aria-disabled:text-(--ui-icon-disabled)');
    wrapper.unmount();
  });

  it('gives the button every attribute it is given', async () => {
    const wrapper = await mountInApp(MagiciansReasonButton, {
      props: { label: 'Add it', class: 'self-end', type: 'submit', 'data-step': 'add' },
    });
    const button = shown();
    expect(button.classList.contains('self-end')).toBe(true);
    expect(button.getAttribute('type')).toBe('submit');
    expect(button.dataset.step).toBe('add');
    wrapper.unmount();
  });
});
