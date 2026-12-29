import { EventEmitter } from 'node:events';
import type { MenuItemConstructorOptions } from 'electron';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { chooseFrom, LOOK_UP_NEEDS, nativeMenu, offerNativeMenus } from './context-menu.ts';
import type { OwnMenu, RightClick } from './context-menu.ts';

const electron = vi.hoisted(() => ({
  app: {
    on: vi.fn<(event: string, attach: (event: object, page: EventEmitter) => void) => void>(),
  },
  BrowserWindow: { fromWebContents: vi.fn<(page: object) => object | null>() },
  clipboard: { writeText: vi.fn<(text: string) => void>() },
  Menu: {
    buildFromTemplate:
      vi.fn<(template: MenuItemConstructorOptions[]) => { popup: (options: object) => void }>(),
  },
}));
vi.mock('electron', () => electron);

const nothing: RightClick = {
  dictionarySuggestions: [],
  editFlags: {
    canUndo: false,
    canRedo: false,
    canCut: false,
    canCopy: false,
    canPaste: false,
    canDelete: false,
    canSelectAll: true,
    canEditRichly: false,
  },
  formControlType: 'none',
  isEditable: false,
  linkURL: '',
  misspelledWord: '',
  selectionText: '',
};

const page = () => ({
  replaceMisspelling: vi.fn<(word: string) => void>(),
  learnSpelling: vi.fn<(word: string) => void>(),
  unlearnSpelling: vi.fn<(word: string) => void>(),
  copyLink: vi.fn<(url: string) => void>(),
  lookUp: vi.fn<() => void>(),
});

const named = (items: MenuItemConstructorOptions[]) =>
  items.map(({ label, role, type }) => label ?? role ?? type);
const itemOf = (items: MenuItemConstructorOptions[], name: string) =>
  items.find(({ label, role }) => (label ?? role) === name)!;
const click = (item: MenuItemConstructorOptions) => Reflect.apply(item.click!, undefined, []);

describe('the right-click menu', () => {
  it('offers suggestions, Learn Spelling and editing on a misspelled word', () => {
    const actions = page();
    const items = nativeMenu(
      'darwin',
      {
        ...nothing,
        dictionarySuggestions: ['their', 'there'],
        editFlags: { ...nothing.editFlags, canCut: true, canCopy: true, canPaste: true },
        isEditable: true,
        misspelledWord: 'thier',
        selectionText: 'thier',
      },
      actions,
    );
    expect(named(items)).toEqual([
      'their',
      'there',
      'separator',
      'Learn Spelling',
      'separator',
      'Look Up',
      'separator',
      'cut',
      'copy',
      'paste',
      'selectAll',
      'separator',
      'Speech',
    ]);
    click(itemOf(items, 'there'));
    expect(actions.replaceMisspelling).toHaveBeenCalledWith('there');
    click(itemOf(items, 'Learn Spelling'));
    expect(actions.learnSpelling).toHaveBeenCalledWith('thier');
    click(itemOf(items, 'Look Up'));
    expect(actions.lookUp).toHaveBeenCalledOnce();
    expect(itemOf(items, 'Speech').submenu).toEqual([
      { role: 'startSpeaking' },
      { role: 'stopSpeaking' },
    ]);
  });

  it('says so when it has no suggestion, and can still learn the word', () => {
    const items = nativeMenu('linux', { ...nothing, misspelledWord: 'zxqv' }, page());
    expect(itemOf(items, 'No Guesses Found').enabled).toBe(false);
    expect(named(items)).toContain('Learn Spelling');
  });

  it('offers Ignore Spelling before Learn Spelling where the app keeps words to ignore', () => {
    const ignoreSpelling = vi.fn<(word: string) => void>();
    const clicked = { ...nothing, isEditable: true, misspelledWord: 'thier' };
    const items = nativeMenu('linux', clicked, page(), { ignoreSpelling });
    expect(named(items).slice(0, 4)).toEqual([
      'No Guesses Found',
      'separator',
      'Ignore Spelling',
      'Learn Spelling',
    ]);
    click(itemOf(items, 'Ignore Spelling'));
    expect(ignoreSpelling).toHaveBeenCalledWith('thier');
    expect(named(nativeMenu('linux', clicked, page()))).not.toContain('Ignore Spelling');
  });

  it('offers Unlearn Spelling first for a word the dictionary has learned', () => {
    const actions = page();
    const clicked = { ...nothing, isEditable: true, selectionText: 'GrimSpec' };
    const items = nativeMenu('linux', clicked, actions, {}, 'GrimSpec');
    expect(named(items).slice(0, 2)).toEqual(['Unlearn Spelling', 'separator']);
    click(itemOf(items, 'Unlearn Spelling'));
    expect(actions.unlearnSpelling).toHaveBeenCalledWith('GrimSpec');
    expect(named(nativeMenu('linux', clicked, actions))).not.toContain('Unlearn Spelling');
  });

  it('enables each edit by what the page says it can do', () => {
    const editFlags = { ...nothing.editFlags, canCut: true, canPaste: false, canSelectAll: false };
    const items = nativeMenu('win32', { ...nothing, editFlags, isEditable: true }, page());
    expect(items).toEqual([
      { role: 'cut', enabled: true },
      { role: 'copy', enabled: false },
      { role: 'paste', enabled: false },
      { role: 'selectAll', enabled: false },
    ]);
  });

  it('offers only to copy and select outside an editor', () => {
    const editFlags = { ...nothing.editFlags, canCopy: true };
    const items = nativeMenu('linux', { ...nothing, editFlags, selectionText: 'words' }, page());
    expect(items).toEqual([
      { role: 'copy', enabled: true },
      { role: 'selectAll', enabled: true },
    ]);
  });

  it('still opens where there is nothing to act on, with the rest disabled', () => {
    const items = nativeMenu('darwin', nothing, page());
    expect(named(items)).toEqual([
      'Look Up',
      'separator',
      'copy',
      'selectAll',
      'separator',
      'Speech',
    ]);
    expect(itemOf(items, 'Look Up')).toMatchObject({ enabled: false, toolTip: LOOK_UP_NEEDS });
    expect(itemOf(items, 'copy').enabled).toBe(false);
  });

  it('copies a link', () => {
    const actions = page();
    const items = nativeMenu('linux', { ...nothing, linkURL: 'https://example.com/' }, actions);
    expect(named(items)).toEqual(['Copy Link', 'separator', 'copy', 'selectAll']);
    click(itemOf(items, 'Copy Link'));
    expect(actions.copyLink).toHaveBeenCalledWith('https://example.com/');
  });

  it("puts an app's own items after the link's and the editing items, before Speech", () => {
    const items = nativeMenu('darwin', { ...nothing, linkURL: 'https://example.com/' }, page(), {
      link: [{ label: 'Edit Link…' }],
      groups: [[{ label: 'Split' }], [{ label: 'Font' }]],
    });
    expect(named(items)).toEqual([
      'Copy Link',
      'Edit Link…',
      'separator',
      'Look Up',
      'separator',
      'copy',
      'selectAll',
      'separator',
      'Split',
      'separator',
      'Font',
      'separator',
      'Speech',
    ]);
  });

  it("opens a link before Copy Link, and leaves Copy Link off a link the app says isn't copyable", () => {
    const clicked = { ...nothing, linkURL: 'https://example.com/' };
    const own = { opening: [{ label: 'Open Link' }], link: [{ label: 'Remove Link' }] };
    expect(named(nativeMenu('linux', clicked, page(), own))).toEqual([
      'Open Link',
      'Copy Link',
      'Remove Link',
      'separator',
      'copy',
      'selectAll',
    ]);
    expect(named(nativeMenu('linux', clicked, page(), { ...own, copyable: false }))).toEqual([
      'Open Link',
      'Remove Link',
      'separator',
      'copy',
      'selectAll',
    ]);
  });

  it("gives an app's link items a group of their own where the link has no address", () => {
    const items = nativeMenu('linux', nothing, page(), { link: [{ label: 'Edit Link…' }] });
    expect(named(items)).toEqual(['Edit Link…', 'separator', 'copy', 'selectAll']);
  });
});

/** What a window's page is to the app: a right click on it comes in as an event. */
function opened(own?: OwnMenu) {
  offerNativeMenus(own);
  const [created, attach] = electron.app.on.mock.calls[0]!;
  expect(created).toBe('web-contents-created');
  const contents = Object.assign(new EventEmitter(), {
    replaceMisspelling: vi.fn<(word: string) => void>(),
    session: {
      addWordToSpellCheckerDictionary: vi.fn<(word: string) => void>(),
      removeWordFromSpellCheckerDictionary: vi.fn<(word: string) => void>(),
      listWordsInSpellCheckerDictionary: vi.fn<() => Promise<string[]>>(async () => ['GrimSpec']),
    },
    showDefinitionForSelection: vi.fn<() => void>(),
  });
  attach({}, contents);
  return contents;
}
const shown = (): MenuItemConstructorOptions[] => electron.Menu.buildFromTemplate.mock.lastCall![0];

describe('every window', () => {
  const popup = vi.fn<(options: object) => void>();

  beforeEach(() => {
    vi.clearAllMocks();
    electron.Menu.buildFromTemplate.mockReturnValue({ popup });
  });

  it('shows the menu over the window that was right-clicked', () => {
    const window = { id: 1 };
    electron.BrowserWindow.fromWebContents.mockReturnValue(window);
    opened().emit('context-menu', {}, nothing);
    expect(popup).toHaveBeenCalledWith({ window });
  });

  it('shows it for a page with no window of its own too', () => {
    electron.BrowserWindow.fromWebContents.mockReturnValue(null);
    opened().emit('context-menu', {}, nothing);
    expect(popup).toHaveBeenCalledWith({ window: undefined });
  });

  it('acts on the page that was right-clicked', () => {
    const contents = opened();
    const clicked = {
      ...nothing,
      dictionarySuggestions: ['their'],
      linkURL: 'https://example.com/',
      misspelledWord: 'thier',
      selectionText: 'thier',
    };
    contents.emit('context-menu', {}, clicked);
    click(itemOf(shown(), 'their'));
    expect(contents.replaceMisspelling).toHaveBeenCalledWith('their');
    click(itemOf(shown(), 'Learn Spelling'));
    expect(contents.session.addWordToSpellCheckerDictionary).toHaveBeenCalledWith('thier');
    expect(contents.session.listWordsInSpellCheckerDictionary).not.toHaveBeenCalled();
    click(itemOf(shown(), 'Copy Link'));
    expect(electron.clipboard.writeText).toHaveBeenCalledWith('https://example.com/');
  });

  it('unlearns a word the dictionary has learned, once it has asked the dictionary', async () => {
    const contents = opened();
    const typing = { ...nothing, isEditable: true };
    const asked = () => {
      const learned = Promise.withResolvers<string[]>();
      contents.session.listWordsInSpellCheckerDictionary.mockReturnValueOnce(learned.promise);
      return learned;
    };
    const first = asked();
    contents.emit('context-menu', {}, { ...typing, selectionText: ' GrimSpec ' });
    expect(popup).not.toHaveBeenCalled();
    first.resolve(['GrimSpec']);
    await first.promise;
    expect(popup).toHaveBeenCalledOnce();
    click(itemOf(shown(), 'Unlearn Spelling'));
    expect(contents.session.removeWordFromSpellCheckerDictionary).toHaveBeenCalledWith('GrimSpec');
    const second = asked();
    contents.emit('context-menu', {}, { ...typing, selectionText: 'Scrivener' });
    second.resolve(['GrimSpec']);
    await second.promise;
    expect(popup).toHaveBeenCalledTimes(2);
    expect(named(shown())).not.toContain('Unlearn Spelling');
  });

  it('shows the menu with no Unlearn Spelling when the dictionary cannot be read', async () => {
    const contents = opened();
    const learned = Promise.withResolvers<string[]>();
    contents.session.listWordsInSpellCheckerDictionary.mockReturnValueOnce(learned.promise);
    contents.emit('context-menu', {}, { ...nothing, isEditable: true, selectionText: 'GrimSpec' });
    learned.reject(new Error('unreadable'));
    await expect(learned.promise).rejects.toThrow('unreadable');
    expect(popup).toHaveBeenCalledOnce();
    expect(named(shown())).toContain('paste');
    expect(named(shown())).not.toContain('Unlearn Spelling');
  });

  it.each([
    ['outside text that can be edited', { selectionText: 'GrimSpec' }],
    ['for several words', { isEditable: true, selectionText: 'Grim Spec' }],
    ['for nothing chosen', { isEditable: true }],
  ])('offers no Unlearn Spelling %s, and asks no dictionary', (_where, clicked) => {
    const contents = opened();
    contents.emit('context-menu', {}, { ...nothing, ...clicked });
    expect(popup).toHaveBeenCalledOnce();
    expect(contents.session.listWordsInSpellCheckerDictionary).not.toHaveBeenCalled();
  });

  it('asks the app for its own items where the page was right-clicked', () => {
    const own = vi.fn<OwnMenu>(() => ({ groups: [[{ label: 'Split' }]] }));
    const contents = opened(own);
    contents.emit('context-menu', {}, nothing);
    expect(own).toHaveBeenCalledWith(contents, nothing);
    expect(named(shown())).toContain('Split');
  });

  it('looks up on macOS', () => {
    const platform = vi.spyOn(process, 'platform', 'get').mockReturnValue('darwin');
    const contents = opened();
    contents.emit('context-menu', {}, { ...nothing, selectionText: 'word' });
    click(itemOf(shown(), 'Look Up'));
    expect(contents.showDefinitionForSelection).toHaveBeenCalledOnce();
    platform.mockRestore();
  });
});

/** A window whose page is zoomed. */
const electronWindow = (zoom: number): Parameters<typeof chooseFrom>[0] =>
  Object.assign(Object.create(null), { webContents: { getZoomFactor: () => zoom } });

describe('a menu of choices', () => {
  const popup = vi.fn<(options: object) => void>();
  /** Closes the menu shown last, as the system says it did. */
  const closed = () =>
    Reflect.apply(Reflect.get(popup.mock.lastCall![0], 'callback'), undefined, []);
  const choices = [
    { id: 'pop', label: 'Move into New Window', enabled: true, says: 'Opens it in a window' },
    { id: 'back', label: 'Move into Main Window', enabled: false },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    electron.Menu.buildFromTemplate.mockReturnValue({ popup });
  });

  it('shows each choice as the system does, with its tooltip, and gives the one chosen', async () => {
    const chosen = chooseFrom(undefined, choices);
    expect(shown().map(({ label, enabled, toolTip }) => [label, enabled, toolTip])).toEqual([
      ['Move into New Window', true, 'Opens it in a window'],
      ['Move into Main Window', false, undefined],
    ]);
    expect(popup.mock.lastCall![0]).toMatchObject({ window: undefined });
    closed();
    click(itemOf(shown(), 'Move into New Window'));
    await expect(chosen).resolves.toBe('pop');
  });

  it('shows a name with an ampersand whole', () => {
    void chooseFrom(undefined, [{ id: 'notes', label: 'Comments & Footnotes', enabled: true }]);
    expect(shown()[0]!.label).toBe('Comments && Footnotes');
  });

  it('parts the choices with a line where one asks for it', () => {
    void chooseFrom(undefined, [choices[0]!, { ...choices[1]!, line: true }]);
    expect(shown().map(({ type, label }) => type ?? label)).toEqual([
      'Move into New Window',
      'separator',
      'Move into Main Window',
    ]);
  });

  it('shows the choices under one as a submenu, with a check at the one in use', async () => {
    const under = [
      { id: 'active', label: 'Active Group', enabled: true, checked: false },
      { id: 'two', label: '2: Install', enabled: true, checked: true },
    ];
    const chosen = chooseFrom(undefined, [{ id: 'in', label: 'Open In', enabled: true, under }]);
    const { submenu } = shown()[0]!;
    const items = Array.isArray(submenu) ? submenu : [];
    expect(items.map(({ label, type, checked }) => [label, type, checked])).toEqual([
      ['Active Group', 'checkbox', false],
      ['2: Install', 'checkbox', true],
    ]);
    click(itemOf(items, '2: Install'));
    await expect(chosen).resolves.toBe('two');
  });

  it('opens at a place of the page as its zoom puts it, or at the pointer', () => {
    const window = electronWindow(1.5);
    void chooseFrom(window, choices, { x: 101, y: 20 });
    expect(popup.mock.lastCall![0]).toMatchObject({ window, x: 152, y: 30 });
    void chooseFrom(window, choices);
    expect(popup.mock.lastCall![0]).not.toHaveProperty('x');
  });

  it('gives nothing when the menu closes with no choice', async () => {
    const chosen = chooseFrom(undefined, choices);
    closed();
    await expect(chosen).resolves.toBeUndefined();
  });
});
