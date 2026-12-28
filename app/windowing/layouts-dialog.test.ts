import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import MagiciansLayoutsDialog from './MagiciansLayoutsDialog.vue';
import { createLayout } from './layout.ts';

const dialogOf = () =>
  mountSuspended(MagiciansLayoutsDialog, {
    attachTo: document.body,
    props: {
      open: true,
      app: 'Notebook',
      builtIn: ['Default', 'Review'],
      description: 'Layouts are kept in Notebook’s settings.',
      saved: [{ name: 'Writing', layout: createLayout(['page']) }],
    },
  });
const inDialog = <T extends Element = HTMLElement>(selector: string) => [
  ...document.body.querySelectorAll<T>(`[role=dialog] ${selector}`),
];
const nameField = () => inDialog<HTMLInputElement>('[data-testid=layout-name]')[0]!;
const saveButton = () => inDialog('[data-testid=layout-save]')[0]!;
/** Saves as the form does, by Return or by its button. */
async function submit() {
  inDialog('form')[0]!.dispatchEvent(new Event('submit', { cancelable: true }));
  await flushPromises();
}
async function typed(text: string) {
  nameField().value = text;
  nameField().dispatchEvent(new Event('input'));
  await flushPromises();
}

describe('MagiciansLayoutsDialog', () => {
  it('lists the built-in layouts first, then the layouts saved, each to restore or delete', async () => {
    const dialog = await dialogOf();
    await flushPromises();
    expect(inDialog('[data-testid=layout] > span').map((each) => each.textContent)).toEqual([
      'Default',
      'Review',
      'Writing',
    ]);
    expect(document.body.querySelector('[role=dialog]')!.textContent).toContain(
      'Layouts are kept in Notebook’s settings.',
    );
    const [keptDefault, keptReview, deleteWriting] = inDialog('[data-testid=layout-delete]');
    expect([keptDefault, keptReview].map((each) => each!.getAttribute('aria-disabled'))).toEqual([
      'true',
      'true',
    ]);
    expect(keptReview!.title).toBe("Review comes with Notebook, so you can't delete it.");
    expect(deleteWriting!.getAttribute('aria-disabled')).toBe('false');
    expect(deleteWriting!.title).toBe('Deletes the Writing layout');
    expect(inDialog('[data-testid=layout-restore]')[2]!.title).toBe(
      'Lays the panels out as Writing has them',
    );
    deleteWriting!.click();
    expect(dialog.emitted('delete')).toEqual([['Writing']]);
    inDialog('[data-testid=layout-restore]')[2]!.click();
    await flushPromises();
    expect(dialog.emitted('restore')).toEqual([['Writing']]);
    expect(dialog.emitted('update:open')).toEqual([[false]]);
    dialog.unmount();
  });

  it('deletes no built-in layout on a click, and says why in its tooltip', async () => {
    const dialog = await dialogOf();
    await flushPromises();
    const [keptDefault] = inDialog('[data-testid=layout-delete]');
    keptDefault!.click();
    expect(dialog.emitted('delete')).toBeUndefined();
    expect(keptDefault!.title).toBe("Default comes with Notebook, so you can't delete it.");
    dialog.unmount();
  });

  it('says what a built-in layout is for, in the tooltip of its Restore', async () => {
    const dialog = await dialogOf();
    await dialog.setProps({ says: { Review: 'It splits the side in two' } });
    expect(inDialog('[data-testid=layout-restore]').map(({ title }) => title)).toEqual([
      'Lays the panels out as Default has them',
      'Lays the panels out as Review has them. It splits the side in two',
      'Lays the panels out as Writing has them',
    ]);
    dialog.unmount();
  });

  it('has its close button in its corner, and says what its field is for', async () => {
    const dialog = await dialogOf();
    await flushPromises();
    expect([...inDialog('[aria-label=Close]')[0]!.classList]).toContain('absolute');
    expect(inDialog('form label')[0]!.textContent).toBe('Save this layout as');
    dialog.unmount();
  });

  it('says that it saves, and saves nothing more meanwhile', async () => {
    const dialog = await dialogOf();
    await typed('Drafting');
    await dialog.setProps({ saving: true });
    expect(saveButton().textContent.trim()).toBe('Saving...');
    expect(saveButton().getAttribute('aria-disabled')).toBe('true');
    expect(saveButton().title).toBe('The app saves a layout now.');
    await submit();
    expect(dialog.emitted('save')).toBeUndefined();
    dialog.unmount();
  });

  it('closes by Escape, saying it has', async () => {
    const dialog = await dialogOf();
    await flushPromises();
    document.body
      .querySelector('[role=dialog]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    expect(dialog.emitted('update:open')).toEqual([[false]]);
    dialog.unmount();
  });

  it('saves under a name typed, saying when it replaces one, and never under Default or no name', async () => {
    const dialog = await dialogOf();
    await flushPromises();
    expect(saveButton().title).toBe('Type a name for the layout first.');
    await submit();
    expect(dialog.emitted('save')).toBeUndefined();
    await typed('default');
    expect(saveButton().title).toBe('Default comes with Notebook. Choose another name.');
    await typed(' review');
    expect(saveButton().title).toBe('Review comes with Notebook. Choose another name.');
    await typed(' writing ');
    expect(saveButton().textContent.trim()).toBe('Replace');
    expect(saveButton().title).toBe("Saves this window's layout in place of writing");
    await typed('Reading');
    expect(saveButton().textContent.trim()).toBe('Save');
    expect(saveButton().title).toBe("Saves this window's layout as Reading");
    await submit();
    expect(dialog.emitted('save')).toEqual([['Reading']]);
    expect(nameField().value).toBe('');
    // Opened again, the name starts empty.
    await typed('Half typed');
    await dialog.setProps({ open: false });
    await dialog.setProps({ open: true });
    await flushPromises();
    expect(nameField().value).toBe('');
    dialog.unmount();
  });
});
