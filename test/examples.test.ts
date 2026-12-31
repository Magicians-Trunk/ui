import { VisGroupedBar } from '@unovis/vue';
import { mediaQueryList } from '@magicians/config/vitest/media-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import { asInAnApp } from '../.storybook/example.ts';
import MagiciansFolderPicker from '../app/folder-picker/MagiciansFolderPicker.vue';
import FormsExample, { ANSWER_MS as FORMS_ANSWER_MS } from '../app/jsonforms/FormsExample.vue';
import CardsExample from '../app/launcher/CardsExample.vue';
import MagiciansTodoPanel from '../app/launcher/MagiciansTodoPanel.vue';
import MagiciansWidgetCard from '../app/launcher/MagiciansWidgetCard.vue';
import MenusExample from '../app/menus/MenusExample.vue';
import NativeControlsExample from '../app/native-controls/NativeControlsExample.vue';
import ReaderExample from '../app/reader/ReaderExample.vue';
import DashboardExample, {
  ANSWER_MS as DASHBOARD_ANSWER_MS,
} from '../app/shell/DashboardExample.vue';
import TooltipsExample from '../app/tooltip/TooltipsExample.vue';
import { TOOLTIP_DELAY_MS } from '../app/tooltip/useTooltip.ts';
import WorkbenchExample from '../app/windowing/WorkbenchExample.vue';
import { pass } from './clock.ts';
import { cutOff } from './cut-off.ts';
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

async function chooseFolder(page: Page, folder: string) {
  page.findComponent(MagiciansFolderPicker).vm.$emit('update:modelValue', folder);
  await pass(FORMS_ANSWER_MS);
}

async function chooseNotes(page: Page) {
  await press('Next');
  await pass(FORMS_ANSWER_MS);
  page.findComponent({ name: 'USelect' }).vm.$emit('update:modelValue', 'notes');
  await pass(FORMS_ANSWER_MS);
}

/** The names on each tab bar of the Windowing example. */
const tabs = () =>
  all('[role=tablist]').map((list) =>
    [...list.querySelectorAll('[role=tab]')].map((tab) => tab.textContent?.trim()),
  );

/** The names of the chosen tabs on a tab bar of the Windowing example. */
const chosenOn = (bar: string) =>
  [...named('[role=tablist]', bar)!.querySelectorAll('[role=tab][aria-selected=true]')].map((tab) =>
    tab.textContent?.trim(),
  );

/** Clicks a tab with the pointer, with a key held. */
async function clickHolding(held: MouseEventInit, name: string) {
  const tab = named('[role=tab]', name)!;
  const init = { bubbles: true, button: 0, detail: 1, ...held };
  tab.dispatchEvent(new PointerEvent('pointerdown', { ...init, pointerId: 1 }));
  tab.dispatchEvent(new MouseEvent('mousedown', init));
  tab.dispatchEvent(new PointerEvent('pointerup', { ...init, pointerId: 1 }));
  tab.dispatchEvent(new MouseEvent('mouseup', init));
  tab.dispatchEvent(new MouseEvent('click', init));
  await pass();
}

/** Drags a tab to a point of the window. */
const drag = (tab: string, x: number, y: number) => dragFrom(named('[role=tab]', tab)!, x, y);

/** What the group that slides over a narrow window shows, if one does. */
const drawer = () => document.body.querySelector('[role=dialog]')?.textContent;

/** Drags what a press on an element carries to a point of the window. */
async function dragFrom(from: HTMLElement, x: number, y: number) {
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

/** What the tooltip of Move to says in the Menus example. */
const MOVES = 'Moves the document to another folder';

/** The Menus example's row of a document. */
const documentRow = (title: string) => all('li').find((each) => each.textContent?.includes(title))!;

async function rightClick(title: string) {
  documentRow(title).dispatchEvent(
    new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 4, clientY: 4 }),
  );
  await pass();
}

/** Chooses an item of the menu that a document's button opens. */
async function choose(title: string, item: string) {
  await press(`Actions for ${title}`);
  await press(item, '[role=menuitem]');
}

const tooltip = () => document.body.querySelector('[data-testid=tooltip]')?.textContent?.trim();

/** What the tooltip says while the pointer rests on a control. */
async function rest(element: HTMLElement) {
  element.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
  await pass(TOOLTIP_DELAY_MS);
  const said = tooltip();
  element.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
  await pass(TOOLTIP_DELAY_MS);
  return said;
}

/** The name of the Tooltips example's first document, which is too long for the list. */
const LONG_TITLE = 'The plum tree at the end of the garden, and why it flowers so early';

/** Turns off the tooltips of an area of the Tooltips example. */
async function turnOff(area: string) {
  document.body
    .querySelector<HTMLInputElement>(
      `[data-testid=tooltips-${area}] input, input[data-testid=tooltips-${area}]`,
    )!
    .click();
  await pass();
}

/** The titles in the Tooltips example's list. */
const titles = () => all('ul[aria-label=Documents] button').map((each) => each.textContent?.trim());

/** Starts the delete of a secret of the Dashboard frame example. */
async function startRemove(name: string) {
  const row = all('ul[aria-label=Secrets] li').find((each) => each.textContent?.includes(name))!;
  row.querySelector('button')!.click();
  await pass();
  await press(`Delete ${name}`, '[role=dialog] button');
}
async function remove(name: string) {
  await startRemove(name);
  await pass(DASHBOARD_ANSWER_MS);
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => mediaQueryList(query, true));
  vi.stubGlobal('innerWidth', 1600);
  vi.stubGlobal('innerHeight', 900);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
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
  it('takes a folder chosen from its list of folders', async () => {
    await shown(FormsExample);
    for (const step of ['Choose a folder', 'garden-backup', '/Users/ann', 'home-backup']) {
      await press(step);
      await pass(FORMS_ANSWER_MS);
    }
    expect(text()).toContain('No folders in here.');
    await press('Use this folder');
    await pass(FORMS_ANSWER_MS);
    expect(all('code').map((each) => each.textContent)).toEqual(['/Users/ann/home-backup']);
    expect(send().title).toBe('Choose a SERVICE to restore first');
  });

  it('says why its button waits, then says what it made', async () => {
    const page = await shown(FormsExample);
    expect(send().title).toBe('Choose the folder of the backup first');
    await chooseFolder(page, '/Users/ann/home-backup');
    expect(page.find('input[type=password]').exists()).toBe(false);
    expect(send().title).toBe('Choose a SERVICE to restore first');
    await chooseNotes(page);
    expect(text()).toContain('November 3');
    send().click();
    await pass(FORMS_ANSWER_MS);
    expect(page.get('[role=status]').text()).toBe('Restored Notes from /Users/ann/home-backup.');
  });

  it('asks for the passphrase of a locked backup only, and says why the wizard failed', async () => {
    const page = await shown(FormsExample);
    await chooseFolder(page, '/Users/ann/garden-backup');
    expect(send().title).toBe('Type the passphrase of the backup first');
    await page.get('input[type=password]').setValue('pear');
    await pass(FORMS_ANSWER_MS);
    await chooseNotes(page);
    send().click();
    await pass(FORMS_ANSWER_MS);
    expect(text()).toContain('This passphrase does not open the backup.');
  });
});

describe('the Native controls example', () => {
  it('saves as often as the person says, and its form sends nothing', async () => {
    const page = await shown(NativeControlsExample);
    await page.findAll('input[type=checkbox]')[1]!.setValue(true);
    await page.findAll('input[type=number]')[1]!.setValue(10);
    expect(page.get('section').text()).toContain('Saves every 10 minutes.');
    const submit = new Event('submit', { bubbles: true, cancelable: true });
    page.get('form').element.dispatchEvent(submit);
    expect(submit.defaultPrevented).toBe(true);
  });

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
    await page.get('[role=separator]').trigger('keydown', { key: 'ArrowRight' });
    await press('Layouts');
    await press('Delete Mine');
    expect(named('button', 'Restore Mine')).toBeUndefined();
    await press('Restore Default');
    expect(width()).toBe(start);
  });

  it('opens a folded group by a drag of its edge, and Escape folds it again', async () => {
    const page = await shown(WorkbenchExample);
    const bar = () => page.get('#pane-secondary').attributes('data-collapsed');
    await page.get('#pane-secondary button[aria-label="Collapse to a strip"]').trigger('click');
    const sash = page.get('[role=separator][aria-label="Secondary Side Bar width"]');
    await sash.trigger('pointerdown', { clientX: 900 });
    await sash.trigger('pointermove', { clientX: 890 });
    expect(bar()).toBe('true');
    await sash.trigger('pointermove', { clientX: 700 });
    expect(bar()).toBe('false');
    await sash.trigger('keydown', { key: 'Escape' });
    expect(bar()).toBe('true');
    await sash.trigger('pointerdown', { clientX: 900 });
    await sash.trigger('pointermove', { clientX: 700 });
    await sash.trigger('pointerup');
    expect(bar()).toBe('false');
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

  it('takes a whole group into another by the empty part of its tab bar', async () => {
    await shown(WorkbenchExample);
    await dragFrom(named('[role=tablist]', 'Secondary Side Bar')!, 800, 300);
    expect(tabs()).toContainEqual(['Page', 'Notes', 'Details', 'History']);
    expect(tabs()).toHaveLength(3);
  });

  it('shows a tab that the person chooses', async () => {
    const page = await shown(WorkbenchExample);
    await press('Notes', '[role=tab]');
    expect(page.get('#pane-editor').text()).toContain('Made-up contents of Notes.');
  });

  it.each([
    ['Command', { metaKey: true }],
    ['Shift', { shiftKey: true }],
  ])('chooses a tab with others by a click with %s, and shows it', async (_key, held) => {
    vi.spyOn(globalThis.navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const page = await shown(WorkbenchExample);
    expect(chosenOn('Editor')).toEqual(['Page']);
    await clickHolding(held, 'Notes');
    expect(chosenOn('Editor')).toEqual(['Page', 'Notes']);
    expect(page.get('#pane-editor').text()).toContain('Made-up contents of Notes.');
  });

  it('folds groups by themselves in a small window, until the person turns that off', async () => {
    vi.stubGlobal('innerWidth', 400);
    const page = await shown(WorkbenchExample);
    const folded = () => page.findAll('[data-collapsed=true]').length;
    expect(folded()).toBeGreaterThan(0);
    const fold = page.get('#pane-editor input[type=checkbox]');
    expect(fold.attributes('title')).toBe(
      'Folds groups to their strips while the window is too small for them',
    );
    await fold.setValue(false);
    expect(folded()).toBe(0);
  });

  it('gives a narrow window to the editor, and slides another group over it', async () => {
    vi.stubGlobal('matchMedia', (query: string) => mediaQueryList(query, false));
    vi.stubGlobal('innerWidth', 600);
    const page = await shown(WorkbenchExample);
    expect(page.find('#pane-editor [data-strip-tab]').exists()).toBe(false);
    expect(drawer()).toBeUndefined();
    await page.get('#pane-primary [data-strip-tab=search]').trigger('click');
    await pass();
    expect(drawer()).toContain('Made-up contents of Search.');
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    await pass();
    expect(drawer()).toBeUndefined();
    await page
      .get('#pane-primary button[aria-label="Bring back Primary Side Bar"]')
      .trigger('click');
    await pass();
    expect(drawer()).toContain('Made-up contents of Search.');
  });

  it.each([true, false])(
    'shows the page in a narrow window once it is below another group, with groups that fold to fit %s',
    async (fits) => {
      const page = await shown(WorkbenchExample);
      await page.get('#pane-editor input[type=checkbox]').setValue(fits);
      await drag('Page', 1100, 760);
      vi.stubGlobal('matchMedia', (query: string) => mediaQueryList(query, false));
      vi.stubGlobal('innerWidth', 300);
      globalThis.dispatchEvent(new Event('resize'));
      await pass();
      const title = named('h1, h2', 'The Workbench')!;
      const place = title.closest<HTMLElement>('[data-group]')!;
      expect(place.dataset.collapsed).toBe('false');
      expect(place.querySelector('[data-strip-tab]')).toBeNull();
    },
  );
});

describe('the Menus example', () => {
  it('says why an open document stays, and deletes it once it is closed', async () => {
    await shown(MenusExample);
    await rightClick('The plum tree');
    const off = named('[role=menuitem]', 'Delete')!;
    expect(off.title).toBe('Close the document before you delete it');
    const moveTo = named('[role=menuitem]', 'Move to')!;
    expect(moveTo.getAttribute('aria-haspopup')).toBe('menu');
    expect(moveTo.querySelector('[title]')?.getAttribute('title')).toBe(MOVES);
    await press('Close', '[role=menuitem]');
    await rightClick('The plum tree');
    await press('Delete', '[role=menuitem]');
    expect(documentRow('The plum tree')).toBeUndefined();
  });

  it('opens, copies and moves a document from its dropdown menu', async () => {
    await shown(MenusExample);
    await choose('Soil notes', 'Open');
    expect(documentRow('Soil notes').textContent).toContain('Research, open');
    await choose('Soil notes', 'Duplicate');
    expect(all('li').at(-1)).toBe(documentRow('Soil notes copy'));
    expect(documentRow('Soil notes copy').textContent).toMatch(/Research$/);
    await press('Actions for Soil notes copy');
    expect(named('[role=menuitem]', 'Move to')!.querySelector(`[title="${MOVES}"]`)).not.toBeNull();
    await press('Move to', '[role=menuitem]');
    expect(all('[role=menu]').at(-1)!.textContent).toBe('DraftsArchive');
    await press('Archive', '[role=menuitem]');
    expect(documentRow('Soil notes copy').textContent).toMatch(/Archive$/);
    expect(documentRow('Soil notes').textContent).toContain('Research, open');
  });
});

describe('the Tooltips example', () => {
  it("turns a group's tooltips off, but not a reason, an icon's or a term's", async () => {
    await shown(TooltipsExample);
    expect(await rest(named('button', 'New document')!)).toBe('Adds a document to the list');
    for (const area of ['toolbar', 'documents']) {
      await turnOff(area);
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

  it("shows a submenu item's tooltip once its group asks for it, and orders the list from there", async () => {
    await shown(TooltipsExample);
    const orderIn = async () => {
      await press('More actions');
      return named('[role=menuitem]', 'Order')!;
    };
    expect(await rest(await orderIn())).toBeUndefined();
    await press('More actions');
    await turnOff('toolbar-submenus');
    expect(await rest(await orderIn())).toBe('Sets which document is first in the list');
    await press('Order', '[role=menuitem]');
    await press('Z to A', '[role=menuitem]');
    expect(titles()[0]).toBe('The plum tree at the end of the garden, and why it flowers so early');
    await press('More actions');
    await press('Order', '[role=menuitem]');
    await press('A to Z', '[role=menuitem]');
    expect(titles()[0]).toBe('Soil notes');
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

  it('gives a new document a name that no other has, and deletes that one alone', async () => {
    await shown(TooltipsExample);
    await press('New document');
    await press('New document');
    await press('Document 3');
    await press('Delete');
    await press('New document');
    const names = ['Document 4', 'Document 5', 'Soil notes'];
    expect(titles()).toEqual([...names, LONG_TITLE]);
    await press('Document 4');
    await press('Delete');
    expect(titles()).toEqual([...names.slice(1), LONG_TITLE]);
  });

  it('gives the whole of a name that is cut off, with its group on or off', async () => {
    await shown(TooltipsExample);
    const long = named('button', LONG_TITLE)!;
    expect(await rest(long)).toBe('Chooses the document');
    cutOff(long);
    expect(await rest(long)).toBe(`${LONG_TITLE}. Chooses the document`);
    await turnOff('documents');
    expect(await rest(long)).toBe(`${LONG_TITLE}. Chooses the document`);
    expect(await rest(named('button', 'Soil notes')!)).toBeUndefined();
  });
});

describe('the Cards example', () => {
  it('lists what waits for the person, each with its link', async () => {
    const page = await shown(CardsExample);
    const todos = page.findComponent(MagiciansTodoPanel);
    expect(todos.findAll('a').map((link) => [link.text(), link.attributes('href')])).toEqual([
      ['Approve the Jellyfin update', 'https://launcher.example.test/changes/1'],
      ['Take the tour', 'https://launcher.example.test/tour'],
    ]);
  });

  it('shows a widget of each kind, with its data', async () => {
    const page = await shown(CardsExample);
    const widget = (title: string) =>
      page.findAllComponents(MagiciansWidgetCard).find((card) => card.get('h3').text() === title)!;
    expect(widget('Disk used').text()).toMatch(/42\s*GB\s*of 500 GB/);
    expect(widget('Recently added').text()).toMatch(
      /The Orchard\s*today\s*Winter Soil\s*yesterday/,
    );
    expect(
      widget('Recently added').find('a[href="https://jellyfin.example.test/1"]').exists(),
    ).toBe(true);
    expect(widget('Guide').get('a[href="https://docs.example.test/"]').text()).toBe(
      'Read the guide',
    );
    const plays = widget('Plays each day');
    expect(plays.findComponent(VisGroupedBar).exists()).toBe(true);
    expect(plays.text()).toContain('Plays');
  });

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
  it('reads the list again, but not while a delete runs', async () => {
    await shown(DashboardExample);
    const refresh = () => named('button', 'Refresh')!;
    expect(named('button', 'Reading the secrets...')!.title).toBe('The list loads now');
    await pass(DASHBOARD_ANSWER_MS);
    expect(refresh().title).toBe('Reads the list again');
    await startRemove('mail-token');
    expect(refresh().title).toBe('The delete of mail-token is running');
    await press('Refresh');
    expect(all('ul[aria-label=Secrets] li')).toHaveLength(3);
    await pass(DASHBOARD_ANSWER_MS);
    await press('Refresh');
    expect(named('div', 'Reading the secrets')).toBeDefined();
    await pass(DASHBOARD_ANSWER_MS);
    expect(all('ul[aria-label=Secrets] li')).toHaveLength(2);
  });

  it('loads as skeletons, then deletes a secret that nothing uses, with a toast', async () => {
    await shown(DashboardExample);
    expect(named('div', 'Reading the secrets')).toBeDefined();
    await pass(DASHBOARD_ANSWER_MS);
    await remove('mail-token');
    expect(text()).toContain('Deleted mail-token.');
    expect(all('ul[aria-label=Secrets] li')).toHaveLength(2);
  });

  it('says why a secret in use stays', async () => {
    await shown(DashboardExample);
    await pass(DASHBOARD_ANSWER_MS);
    await remove('database-password');
    expect(text()).toContain('Wiki uses database-password, so it stays.');
    expect(all('ul[aria-label=Secrets] li')).toHaveLength(3);
  });
});

describe('the Tree and reader example', () => {
  it('shows the page chosen in the tree, with its headings in the other panel', async () => {
    const page = await shown(ReaderExample);
    expect(page.get('article h1').text()).toBe('Start a garden');
    await press('Fruit trees', '[role=treeitem] button');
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

  it('keeps a stop for Tab in the tree when the row that had it folds away', async () => {
    const page = await shown(ReaderExample);
    const stop = () =>
      all('[role=treeitem][tabindex="0"]').map((row) => row.getAttribute('aria-label'));
    await press('Beans', '[role=treeitem] button');
    expect(stop()).toEqual(['Beans']);
    await page.get('button[title="Hides the pages in Grow"]').trigger('click');
    expect(stop()).toEqual(['Start a garden']);
    const [row] = all('[role=treeitem][tabindex="0"]');
    row!.focus();
    row!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    await pass();
    expect(document.activeElement).toBe(row);
  });
});
