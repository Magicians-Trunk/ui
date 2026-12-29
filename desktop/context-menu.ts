import { app, BrowserWindow, clipboard, Menu } from 'electron';
import type { ContextMenuParams, MenuItemConstructorOptions, WebContents } from 'electron';
import { plainNames, withoutSublabels, withReason } from './menu-reason.ts';

/**
 * Builds a native menu, as every Magicians app builds one: no item prints a reason under its name,
 * since a `sublabel` becomes the item's tooltip (`withoutSublabels`).
 *
 * @public
 */
export const buildMenu = (template: readonly MenuItemConstructorOptions[]) =>
  Menu.buildFromTemplate(withoutSublabels(template));

/**
 * Builds a native menu whose names are plain words, which show each `&` that they hold. In
 * `buildMenu`, one `&` marks the key of an item.
 *
 * @public
 */
export const plainMenu = (template: readonly MenuItemConstructorOptions[]) =>
  buildMenu(plainNames(template));

/** What is under a right click. */
export type RightClick = Pick<
  ContextMenuParams,
  | 'dictionarySuggestions'
  | 'editFlags'
  | 'formControlType'
  | 'isEditable'
  | 'linkURL'
  | 'misspelledWord'
  | 'selectionText'
>;

/** What the menu's own items do: the rest are roles, which the system carries out. */
export interface PageActions {
  /** Puts `word` in place of the misspelt word. */
  replaceMisspelling: (word: string) => void;
  /** Adds `word` to the spelling dictionary of the page's session. */
  learnSpelling: (word: string) => void;
  /** Takes `word` out of the spelling dictionary of the page's session. */
  unlearnSpelling: (word: string) => void;
  /** Copies `url`, the link's address, to the clipboard. */
  copyLink: (url: string) => void;
  /** Shows the definition of the chosen text, as macOS's Look Up does. */
  lookUp: () => void;
}

/**
 * What an app adds to the menu where the person right-clicked. Items for the link clicked go
 * `opening` before the system's Copy Link and `link` after it. Its groups go after the editing
 * items, before Speech, as macOS apps place theirs. A link that is no address, as one inside an
 * app's own document may be, is not `copyable`, and has no Copy Link.
 */
export interface OwnItems {
  opening?: MenuItemConstructorOptions[];
  link?: MenuItemConstructorOptions[];
  copyable?: boolean;
  groups?: MenuItemConstructorOptions[][];
  /**
   * Ignores a misspelt word for as long as the app keeps its list, as Ignore Spelling does before
   * Learn Spelling (L&L manual 15.2.5, Spell Check Contextual Menu). An app that keeps no such list
   * leaves the item out.
   */
  ignoreSpelling?: (word: string) => void;
}

/** What an app adds where the person right-clicked a page, if anything. */
export type OwnMenu = (page: WebContents, clicked: RightClick) => OwnItems | undefined;

const SEPARATOR: MenuItemConstructorOptions = { type: 'separator' };

/**
 * Suggestions, Ignore Spelling where the app keeps a list of words to ignore, and Learn Spelling
 * for a misspelt word, or Unlearn Spelling for a word the dictionary has learned, as macOS's own
 * text has them (L&L manual 15.2.5, Spell Check Contextual Menu).
 */
function spellingItems(
  { dictionarySuggestions, misspelledWord }: RightClick,
  page: PageActions,
  learned: string | undefined,
  ignore: OwnItems['ignoreSpelling'],
): MenuItemConstructorOptions[][] {
  if (learned !== undefined) {
    return [[{ label: 'Unlearn Spelling', click: () => page.unlearnSpelling(learned) }]];
  }
  if (misspelledWord === '') {
    return [];
  }
  const suggestions = dictionarySuggestions.map((word) => ({
    label: word,
    click: () => page.replaceMisspelling(word),
  }));
  return [
    suggestions.length > 0 ? suggestions : [{ label: 'No Guesses Found', enabled: false }],
    [
      ...(ignore ? [{ label: 'Ignore Spelling', click: () => ignore(misspelledWord) }] : []),
      { label: 'Learn Spelling', click: () => page.learnSpelling(misspelledWord) },
    ],
  ];
}

function editingItems({ editFlags, isEditable }: RightClick): MenuItemConstructorOptions[] {
  const copy: MenuItemConstructorOptions = { role: 'copy', enabled: editFlags.canCopy };
  const selectAll: MenuItemConstructorOptions = {
    role: 'selectAll',
    enabled: editFlags.canSelectAll,
  };
  if (!isEditable) {
    return [copy, selectAll];
  }
  return [
    { role: 'cut', enabled: editFlags.canCut },
    copy,
    { role: 'paste', enabled: editFlags.canPaste },
    selectAll,
  ];
}

/** Why Look Up is off: it looks up the words chosen. */
export const LOOK_UP_NEEDS = 'Choose words first.';
/**
 * The menu a right click gets, as the system's own. Electron has no role for Look Up, and its
 * Services role only suits the application menu, so macOS gets Look Up by a call and no Services.
 * `learned` is the word clicked when the dictionary has learned it.
 */
export function nativeMenu(
  platform: NodeJS.Platform,
  clicked: RightClick,
  page: PageActions,
  own: OwnItems = {},
  learned?: string,
): MenuItemConstructorOptions[] {
  const macOS = platform === 'darwin';
  const groups: MenuItemConstructorOptions[][] = [
    ...spellingItems(clicked, page, learned, own.ignoreSpelling),
    [
      ...(own.opening ?? []),
      ...(clicked.linkURL === '' || own.copyable === false
        ? []
        : [{ label: 'Copy Link', click: () => page.copyLink(clicked.linkURL) }]),
      ...(own.link ?? []),
    ],
    macOS
      ? [
          {
            ...withReason('Look Up', clicked.selectionText === '' ? LOOK_UP_NEEDS : undefined),
            enabled: clicked.selectionText !== '',
            click: page.lookUp,
          },
        ]
      : [],
    editingItems(clicked),
    ...(own.groups ?? []),
    macOS
      ? [{ label: 'Speech', submenu: [{ role: 'startSpeaking' }, { role: 'stopSpeaking' }] }]
      : [],
  ];
  return groups
    .filter((group) => group.length > 0)
    .flatMap((group) => [SEPARATOR, ...group])
    .slice(1);
}

function pageActions(contents: WebContents): PageActions {
  return {
    replaceMisspelling: (word) => contents.replaceMisspelling(word),
    learnSpelling: (word) => contents.session.addWordToSpellCheckerDictionary(word),
    unlearnSpelling: (word) => contents.session.removeWordFromSpellCheckerDictionary(word),
    copyLink: (url) => clipboard.writeText(url),
    lookUp: () => contents.showDefinitionForSelection(),
  };
}

/**
 * Electron shows nothing on a right click unless something tells it to. This tells it once for
 * the whole app, so every window has the menu however it opened. A page that takes the right
 * click for itself, as the binder does, cancels it, and Electron then never asks. `own` gives an
 * app's own items where it has them, such as in the text of a document.
 */
export function offerNativeMenus(own?: OwnMenu): void {
  app.on('web-contents-created', (_event, contents) => {
    const show = (params: ContextMenuParams, learned?: string) => {
      const added = own?.(contents, params);
      const template = nativeMenu(process.platform, params, pageActions(contents), added, learned);
      const window = BrowserWindow.fromWebContents(contents) ?? undefined;
      plainMenu(template).popup({ window });
    };
    contents.on('context-menu', (_clicked, params) => {
      const word = unlearnable(params);
      if (word === undefined) {
        show(params);
        return;
      }
      void contents.session.listWordsInSpellCheckerDictionary().then(
        (learned) => show(params, learned.includes(word) ? word : undefined),
        // A dictionary that can't be read has no word to unlearn, and the menu shows without one.
        () => show(params),
      );
    });
  });
}

/**
 * The one word a right click chose in editable text, where it is not misspelt. The dictionary may
 * have learned it, and then the person can unlearn it.
 */
function unlearnable({ isEditable, misspelledWord, selectionText }: RightClick) {
  const word = selectionText.trim();
  if (!isEditable || misspelledWord !== '' || word === '' || /\s/u.test(word)) {
    return undefined;
  }
  return word;
}

/** A choice in a menu a page asks for, as a tab's right-click menu: its id, words and tooltip. */
export interface MenuChoice {
  id: string;
  label: string;
  enabled: boolean;
  says?: string;
  /** Whether a line parts it from the choice before it. */
  line?: boolean;
  /** Whether it is in use, which a check shows. With nothing said, it has no check. */
  checked?: boolean;
  /** The choices of its submenu, where it opens one. */
  under?: readonly MenuChoice[];
}

/** The items of a menu of choices, each of which gives its id once the person chooses it. */
const itemsOf = (
  choices: readonly MenuChoice[],
  choose: (id: string) => void,
): MenuItemConstructorOptions[] =>
  choices.flatMap(({ id, label, enabled, says, line, checked, under }) => [
    ...(line ? [SEPARATOR] : []),
    {
      label,
      enabled,
      ...(says === undefined ? {} : { toolTip: says }),
      ...(checked === undefined ? {} : { type: 'checkbox' as const, checked }),
      ...(under ? { submenu: itemsOf(under, choose) } : { click: () => choose(id) }),
    },
  ]);

/** A place in a page, in its own pixels, which the zoom of the page scales. */
export interface PagePlace {
  x: number;
  y: number;
}

/** A place of a window's page as a menu takes it: in the window's whole pixels. */
function inWindow({ webContents }: BrowserWindow, { x, y }: PagePlace) {
  const zoom = webContents.getZoomFactor();
  return { x: Math.round(x * zoom), y: Math.round(y * zoom) };
}

/**
 * Shows a menu of choices, as the system's own, and gives the one chosen. It opens at the pointer,
 * or `at` a place of the window's page, as for a key. It gives nothing when the person closes the
 * menu without a choice. The menu says it closed before it says what the person chose in it, so the
 * code hears its close a turn later.
 */
export function chooseFrom(
  window: BrowserWindow | undefined,
  choices: readonly MenuChoice[],
  at?: PagePlace,
): Promise<string | undefined> {
  return new Promise((resolve) => {
    plainMenu(itemsOf(choices, resolve)).popup({
      window,
      ...(window && at ? inWindow(window, at) : {}),
      callback: () => setImmediate(() => resolve(undefined)),
    });
  });
}
