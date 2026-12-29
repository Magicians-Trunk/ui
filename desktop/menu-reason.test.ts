import { Menu } from 'electron';
import { describe, expect, it, vi } from 'vite-plus/test';
import { plainNames, unreasonedItems, withoutSublabels, withReason } from './menu-reason.ts';

// A built menu, as Electron's Menu makes one: its items, here none.
vi.mock('electron', () => ({
  Menu: class {
    items = [];
  },
}));

describe('withReason()', () => {
  it('leaves an item with no reason as named', () => {
    expect(withReason('Start', undefined)).toEqual({ label: 'Start' });
  });

  it('says the reason only as the tooltip, never in or under the name', () => {
    expect(withReason('&Start', 'Already running')).toEqual({
      label: '&Start',
      toolTip: 'Already running',
    });
  });
});

describe('withoutSublabels()', () => {
  it('takes every sublabel out, at any depth, saying it as the tooltip', () => {
    expect(
      withoutSublabels([
        { label: 'Start', enabled: false, sublabel: 'Already running' },
        {
          label: 'More',
          submenu: [{ label: 'Stop', enabled: false, sublabel: 'Not running', toolTip: 'Own' }],
        },
      ]),
    ).toEqual([
      { label: 'Start', enabled: false, toolTip: 'Already running' },
      { label: 'More', submenu: [{ label: 'Stop', enabled: false, toolTip: 'Own' }] },
    ]);
  });

  it('passes on a submenu that is already built, as it is', () => {
    const built = new Menu();
    expect(withoutSublabels([{ label: 'Recent', submenu: built }])).toEqual([
      { label: 'Recent', submenu: built },
    ]);
  });

  it('leaves a template with no sublabels as it is', () => {
    const template = [{ label: 'Open', toolTip: 'Opens it' }, { type: 'separator' as const }];
    expect(withoutSublabels(template)).toEqual(template);
  });
});

describe('plainNames()', () => {
  it('keeps each ampersand of a name, at any depth, and all else as it is', () => {
    expect(
      plainNames([
        { type: 'separator' },
        { label: 'View', submenu: [{ label: 'Comments & Footnotes', enabled: false }] },
      ]),
    ).toEqual([
      { type: 'separator' },
      { label: 'View', submenu: [{ label: 'Comments && Footnotes', enabled: false }] },
    ]);
    const built = new Menu();
    expect(plainNames([{ role: 'help', submenu: built }])).toEqual([
      { role: 'help', submenu: built },
    ]);
  });
});

describe('unreasonedItems()', () => {
  it('names each item off with no reason, and each with a sublabel, at any depth', () => {
    expect(
      unreasonedItems([
        { label: 'File', submenu: [{ label: 'Close', enabled: false }] },
        { label: 'Open', sublabel: 'Opens it' },
        { id: 'back', label: 'Back' },
      ]),
    ).toEqual(['File > Close: off with no reason', 'Open: a sublabel']);
  });

  it('counts an item the app turns off after the menu is built', () => {
    const template = [
      { id: 'back', label: 'Back' },
      { id: 'reload', label: 'Reload', toolTip: 'Why' },
    ];
    expect(unreasonedItems(template, new Set(['back', 'reload']))).toEqual([
      'Back: off with no reason',
    ]);
  });

  it("leaves out separators, headers and the system's own role items", () => {
    expect(
      unreasonedItems([
        { type: 'separator', enabled: false },
        { type: 'header', label: 'Favorites', enabled: false },
        { role: 'undo', enabled: false },
        { id: 'x', enabled: false, toolTip: 'Why' },
        { enabled: false },
      ]),
    ).toEqual(['?: off with no reason']);
  });

  it('names an item by its id or type where it has no label', () => {
    expect(
      unreasonedItems([
        { id: 'save', enabled: false },
        { type: 'checkbox', enabled: false },
      ]),
    ).toEqual(['save: off with no reason', 'checkbox: off with no reason']);
  });
});
