// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { opensLater, withoutInlineReasons } from './menu-items.ts';
import { titledLabels } from './submenu-titles.ts';

const REASON = 'Select two or more items in the binder to merge them.';

describe('withoutInlineReasons()', () => {
  it('drops an unavailable item’s description, and says its reason as the tooltip and description', () => {
    expect(
      withoutInlineReasons([{ label: 'Merge', 'aria-disabled': 'true', description: REASON }]),
    ).toEqual([
      { label: 'Merge', 'aria-disabled': 'true', title: REASON, 'aria-description': REASON },
    ]);
  });

  it('does the same for a disabled item, its reason from its title when it has no description', () => {
    expect(withoutInlineReasons([[{ label: 'Merge', disabled: true, title: REASON }]])).toEqual([
      [{ label: 'Merge', disabled: true, title: REASON, 'aria-description': REASON }],
    ]);
  });

  it('keeps the accessible description it is given over a description drawn', () => {
    const [item] = withoutInlineReasons([
      { label: 'Delete', 'aria-disabled': true, description: 'drawn', 'aria-description': REASON },
    ]);
    expect(item).toEqual({
      label: 'Delete',
      'aria-disabled': true,
      title: REASON,
      'aria-description': REASON,
    });
  });

  it('reaches into submenus, in groups or not', () => {
    const [style] = withoutInlineReasons([
      [{ label: 'Style', children: [[{ label: 'Body', disabled: true, description: REASON }]] }],
    ])[0]!;
    expect(style!.children).toEqual([
      [{ label: 'Body', disabled: true, title: REASON, 'aria-description': REASON }],
    ]);
  });

  it('draws an off item that opens a submenu as any other off item, with no submenu', () => {
    const children = [{ label: 'Body', title: 'Makes it body text' }];
    expect(
      withoutInlineReasons([
        { label: 'Style', 'aria-disabled': true, title: REASON, children },
        { label: 'Layout', disabled: true, description: REASON, children },
      ]),
    ).toEqual([
      { label: 'Style', 'aria-disabled': true, title: REASON, 'aria-description': REASON },
      { label: 'Layout', disabled: true, title: REASON, 'aria-description': REASON },
    ]);
  });

  it('gives an off item with no reason no tooltip', () => {
    expect(withoutInlineReasons([{ label: 'Merge', disabled: true }])).toEqual([
      { label: 'Merge', disabled: true },
    ]);
  });

  it('leaves an item that can be chosen as it is, its description too', () => {
    const items = [{ label: 'Open', description: 'In a tab of its own', title: 'Open it' }];
    expect(withoutInlineReasons(items)).toEqual(items);
  });
});

const under = () => [[{ label: 'Body', title: 'Makes it body text' }]];

describe('opensLater()', () => {
  it('makes a submenu once, and only as something reads it', () => {
    let made = 0;
    const folder = opensLater({ label: 'Draft', title: 'Opens Draft' }, () => {
      made += 1;
      return [[{ label: 'Merge', disabled: true, description: REASON }]];
    });
    const [shown] = withoutInlineReasons([[folder]])[0]!;
    expect(titledLabels([[shown!]])).toEqual(['item-label']);
    expect(shown!.label).toBe('Draft');
    expect(made).toBe(0);
    expect(shown!.children).toEqual([
      [{ label: 'Merge', disabled: true, title: REASON, 'aria-description': REASON }],
    ]);
    expect(shown!.children).toBe(shown!.children);
    expect(made).toBe(1);
  });

  it('draws a submenu with no groups as it is made', () => {
    const style = opensLater({ label: 'Style', title: 'Opens the styles' }, () => [
      { label: 'Body', disabled: true, description: REASON },
    ]);
    const [shown] = withoutInlineReasons([style]);
    expect(shown!.children).toEqual([
      { label: 'Body', disabled: true, title: REASON, 'aria-description': REASON },
    ]);
  });

  it('names the label of its own slot, and makes nothing for an item that is off', () => {
    const listed = opensLater({ label: 'Style', slot: 'list', title: 'Opens the styles' }, under);
    expect(titledLabels([listed])).toEqual(['list-label', 'item-label']);
    const off = opensLater({ label: 'Style', disabled: true, title: REASON }, under);
    expect(withoutInlineReasons([off])).toEqual([
      { label: 'Style', disabled: true, title: REASON, 'aria-description': REASON },
    ]);
  });
});
