import { mediaQueryList } from '@magicians/config/vitest/media-query';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import { asInAnApp } from '../.storybook/example.ts';
import MagiciansFolderPicker from '../app/folder-picker/MagiciansFolderPicker.vue';
import FormsExample from '../app/jsonforms/FormsExample.vue';
import CardsExample from '../app/launcher/CardsExample.vue';
import MenusExample from '../app/menus/MenusExample.vue';
import NativeControlsExample from '../app/native-controls/NativeControlsExample.vue';
import ReaderExample from '../app/reader/ReaderExample.vue';
import DashboardExample from '../app/shell/DashboardExample.vue';
import TooltipsExample from '../app/tooltip/TooltipsExample.vue';
import WorkbenchExample from '../app/windowing/WorkbenchExample.vue';
import { mountInApp } from './in-app.ts';

type Page = Awaited<ReturnType<typeof mountInApp>>;
const pages: Page[] = [];

/** Mounts an example as its story shows it, with the clock held. */
async function shown(example: Component) {
  vi.useFakeTimers();
  const page = await mountInApp(example);
  pages.push(page);
  return page;
}
/** Runs the clock on, with the work that its timers start. */
async function pass(ms = 100) {
  await vi.advanceTimersByTimeAsync(ms);
  for (let turn = 0; turn < 12; turn += 1) {
    await vi.advanceTimersByTimeAsync(0);
    await flushPromises();
  }
}

const all = (selector: string) => [...document.body.querySelectorAll<HTMLElement>(selector)];
const named = (selector: string, name: string) =>
  all(selector).find(
    (each) => each.getAttribute('aria-label') === name || each.textContent?.trim() === name,
  );
async function press(name: string, selector = 'button') {
  named(selector, name)!.click();
  await pass();
}
const text = () => document.body.textContent;

/** The Forms example's own button. */
const send = () => named('button', 'Restore the SERVICE')!;

async function choose(page: Page, folder: string) {
  page.findComponent(MagiciansFolderPicker).vm.$emit('update:modelValue', folder);
  await pass(1000);
}

async function chooseNotes(page: Page) {
  await press('Next');
  await pass(1000);
  page.findComponent({ name: 'USelect' }).vm.$emit('update:modelValue', 'notes');
  await pass(1000);
}

/** The names on each tab bar of the Windowing example. */
const tabs = () =>
  all('[role=tablist]').map((list) =>
    [...list.querySelectorAll('[role=tab]')].map((tab) => tab.textContent?.trim()),
  );

/** Drags a tab to a point of the window. */
async function drag(tab: string, x: number, y: number) {
  const from = named('[role=tab]', tab)!;
  const at = (type: string, clientX: number, clientY: number) =>
    from.dispatchEvent(
      new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientX, clientY }),
    );
  at('pointerdown', 5, 5);
  at('pointermove', 40, 40);
  at('pointermove', x, y);
  await pass();
  at('pointerup', x, y);
  // The pointer moves on, which ends the drag for the page's tooltips.
  at('pointermove', x, y);
  await pass();
}

/** The Menus example's row of a document. */
const documentRow = (title: string) => all('li').find((each) => each.textContent?.includes(title))!;

async function rightClick(title: string) {
  documentRow(title).dispatchEvent(
    new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 4, clientY: 4 }),
  );
  await pass();
}

const tooltip = () => document.body.querySelector('[data-testid=tooltip]')?.textContent?.trim();

/** What the tooltip says while the pointer rests on a control. */
async function rest(element: HTMLElement) {
  element.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
  await pass(1000);
  const said = tooltip();
  element.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
  await pass(1000);
  return said;
}

/** The titles in the Tooltips example's list. */
const titles = () => all('ul[aria-label=Documents] button').map((each) => each.textContent?.trim());

/** Deletes a secret of the Dashboard frame example. */
async function remove(name: string) {
  const row = all('ul[aria-label=Secrets] li').find((each) => each.textContent?.includes(name))!;
  row.querySelector('button')!.click();
  await pass();
  await press(`Delete ${name}`, '[role=dialog] button');
  await pass(1000);
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => mediaQueryList(query, true));
  vi.stubGlobal('innerWidth', 1600);
  vi.stubGlobal('innerHeight', 900);
});
afterEach(() => {
  vi.useRealTimers();
  for (const page of pages.splice(0)) {
    page.unmount();
  }
  vi.unstubAllGlobals();
  document.body.replaceChildren();
  sessionStorage.clear();
});

describe('the code of an example', () => {
  it('imports each module of the layer by the path that an app uses', () => {
    const code =
      "import A from './A.vue';\nimport B from '../shell/B.vue';\nimport { h } from 'vue';";
    expect(asInAnApp(code, 'menus')).toBe(
      "import A from '@magicians/ui/app/menus/A.vue';\nimport B from '@magicians/ui/app/shell/B.vue';\nimport { h } from 'vue';",
    );
  });
});

describe('the Forms example', () => {
  it('says why its button waits, then says what it made', async () => {
    const page = await shown(FormsExample);
    expect(send().title).toBe('Choose the folder of the backup first');
    await choose(page, '/Users/ann/home-backup');
    expect(page.find('input[type=password]').exists()).toBe(false);
    expect(send().title).toBe('Choose a SERVICE to restore first');
    await chooseNotes(page);
    expect(text()).toContain('November 3');
    send().click();
    await pass(1000);
    expect(page.get('[role=status]').text()).toBe('Restored Notes from /Users/ann/home-backup.');
  });

  it('asks for the passphrase of a locked backup only, and says why the wizard failed', async () => {
    const page = await shown(FormsExample);
    await choose(page, '/Users/ann/garden-backup');
    expect(send().title).toBe('Type the passphrase of the backup first');
    await page.get('input[type=password]').setValue('pear');
    await pass(1000);
    await chooseNotes(page);
    send().click();
    await pass(1000);
    expect(text()).toContain('This passphrase does not open the backup.');
  });
});

describe('the Native controls example', () => {
  it('keeps each choice, and shows it in the page', async () => {
    const page = await shown(NativeControlsExample);
    const sample = page.get('section');
    await page.get('select').setValue('font-mono');
    await page.get('input[type=radio][value=markdown]').setValue(true);
    const [size, minutes] = page.findAll('input[type=number]');
    await size!.setValue(24);
    await page.findAll('input[type=checkbox]')[0]!.setValue(false);
    expect(sample.classes()).toEqual(expect.arrayContaining(['font-mono', 'whitespace-nowrap']));
    expect(sample.attributes('style')).toContain('1.5rem');
    expect(sample.text()).toContain('# The plum tree');
    expect(minutes!.attributes('title')).toBe('Turn on Save by itself first');
    await page.findAll('input[type=checkbox]')[1]!.setValue(true);
    expect(sample.text()).toContain('Saves every 5 minutes.');
    expect(minutes!.attributes('title')).toBe('Sets how often the page saves by itself');
  });
});

describe('the Windowing example', () => {
  it('folds a group to its strip, and brings it back on the tab chosen there', async () => {
    const page = await shown(WorkbenchExample);
    const bar = () => page.get('#pane-secondary');
    expect(bar().attributes('data-collapsed')).toBe('false');
    await bar().get('button[aria-label="Collapse to a strip"]').trigger('click');
    expect(bar().attributes('data-collapsed')).toBe('true');
    await bar().get('[data-strip-tab=history]').trigger('click');
    expect(bar().attributes('data-collapsed')).toBe('false');
    expect(bar().text()).toContain('Made-up contents of History.');
  });

  it('moves a sash, then puts back a layout that it saved', async () => {
    const page = await shown(WorkbenchExample);
    const width = () => page.get('#pane-primary').attributes('style');
    const start = width();
    await press('Layouts');
    const name = document.body.querySelector<HTMLInputElement>('[data-testid=layout-name]')!;
    name.value = 'Mine';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    await pass();
    document.body
      .querySelector('[role=dialog] form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await pass();
    await page.get('[role=separator]').trigger('keydown', { key: 'ArrowRight' });
    expect(width()).not.toBe(start);
    await press('Restore Mine');
    expect(width()).toBe(start);
  });

  it('takes a tab into another group, and splits a group with one', async () => {
    await shown(WorkbenchExample);
    expect(tabs()).toHaveLength(4);
    await drag('History', 800, 300);
    expect(tabs()).toContainEqual(['Page', 'Notes', 'History']);
    await drag('Search', 800, 560);
    expect(tabs()).toHaveLength(5);
    expect(tabs()).toContainEqual(['Search']);
  });
});

describe('the Menus example', () => {
  it('says why an open document stays, and deletes it once it is closed', async () => {
    await shown(MenusExample);
    await rightClick('The plum tree');
    const off = named('[role=menuitem]', 'Delete')!;
    expect(off.title).toBe('Close the document before you delete it');
    expect(named('[role=menuitem]', 'Move to')!.getAttribute('aria-haspopup')).toBe('menu');
    await press('Close', '[role=menuitem]');
    await pass(1000);
    await rightClick('The plum tree');
    await press('Delete', '[role=menuitem]');
    expect(documentRow('The plum tree')).toBeUndefined();
  });
});

describe('the Tooltips example', () => {
  it("turns a group's tooltips off, but not a reason, an icon's or a term's", async () => {
    await shown(TooltipsExample);
    expect(await rest(named('button', 'New document')!)).toBe('Adds a document to the list');
    for (const area of ['toolbar', 'documents']) {
      const box = document.body.querySelector<HTMLInputElement>(
        `[data-testid=tooltips-${area}] input, input[data-testid=tooltips-${area}]`,
      )!;
      box.click();
      await pass();
    }
    expect(await rest(named('button', 'New document')!)).toBeUndefined();
    expect(await rest(named('button', 'Reverse the order')!)).toBe(
      'Lists the documents the other way round',
    );
    expect(await rest(named('button', 'Delete')!)).toBe('Choose a document to delete first');
    expect(await rest(named('span', 'snapshots')!)).toBe(
      'A copy of a document as it was at one time',
    );
  });

  it('adds, orders and deletes its documents', async () => {
    await shown(TooltipsExample);
    await press('New document');
    expect(titles()[0]).toBe('Document 3');
    await press('Reverse the order');
    expect(titles().at(-1)).toBe('Document 3');
    await press('Document 3');
    await press('Delete');
    expect(titles()).not.toContain('Document 3');
  });
});

describe('the Cards example', () => {
  it('turns Install into the Installed badge, and adds the SERVICE to the list', async () => {
    const page = await shown(CardsExample);
    expect(text()).toContain('1 SERVICE running');
    await page.get('button[title="Sets up Wiki on this install"]').trigger('click');
    await press('Install 1.9');
    expect(text()).toContain('3 SERVICEs running');
    expect(text().match(/Installed/g)).toHaveLength(2);
    for (const state of ['OK', 'Warning', 'Error', 'Not known']) {
      expect(text()).toContain(state);
    }
  });
});

describe('the Dashboard frame example', () => {
  it('loads as skeletons, then deletes a secret that nothing uses, with a toast', async () => {
    await shown(DashboardExample);
    expect(named('div', 'Reading the secrets')).toBeDefined();
    await pass(1000);
    await remove('mail-token');
    expect(text()).toContain('Deleted mail-token.');
    expect(all('ul[aria-label=Secrets] li')).toHaveLength(2);
  });

  it('says why a secret in use stays', async () => {
    await shown(DashboardExample);
    await pass(1000);
    await remove('database-password');
    expect(text()).toContain('Wiki uses database-password, so it stays.');
    expect(all('ul[aria-label=Secrets] li')).toHaveLength(3);
  });
});

describe('the Tree and reader example', () => {
  it('shows the page chosen in the tree, with its headings in the other panel', async () => {
    const page = await shown(ReaderExample);
    expect(page.get('article h1').text()).toBe('Start a garden');
    await page.get('[role=tree] button[title="Opens Fruit trees"]').trigger('click');
    expect(page.get('article h1').text()).toBe('Fruit trees');
    expect(all('a[href^="#trees"]').map((link) => link.textContent)).toEqual([
      'Plant a tree',
      'Prune a tree',
    ]);
    const [row] = all('[role=treeitem][tabindex="0"]');
    row!.focus();
    for (const key of ['ArrowDown', 'Enter']) {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await pass();
    }
    expect(page.get('article h1').text()).toBe('Beans');
  });
});
