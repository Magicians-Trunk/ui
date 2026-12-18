// @vitest-environment node
import { describe, expect, it } from 'vite-plus/test';
import { createLayout } from '../../app/windowing/layout.ts';
import {
  builtInNamed,
  DEFAULT_LAYOUT,
  layoutNamed,
  withLayout,
  withoutLayout,
} from '../../app/windowing/saved-layouts.ts';

const one = createLayout(['one']);
const two = createLayout(['two']);

describe('layouts saved under a name', () => {
  it('know a built-in layout by its own name, and a name whatever its case', () => {
    const builtIn = [DEFAULT_LAYOUT, 'Review'];
    expect([' default ', 'REVIEW', 'Writing'].map((name) => builtInNamed(builtIn, name))).toEqual([
      'Default',
      'Review',
      undefined,
    ]);
    const saved = [{ name: 'Writing', layout: one }];
    expect(layoutNamed(saved, ' writing ')).toBe(saved[0]);
    expect(layoutNamed(saved, 'Reading')).toBeUndefined();
  });

  it('save one in place of one by its name, or else at the end, and take one away', () => {
    const saved = withLayout([], ' Writing ', one);
    expect(saved).toEqual([{ name: 'Writing', layout: one }]);
    const replaced = withLayout([...saved, { name: 'Reading', layout: one }], 'WRITING', two);
    expect(replaced).toEqual([
      { name: 'WRITING', layout: two },
      { name: 'Reading', layout: one },
    ]);
    expect(withoutLayout(replaced, 'writing')).toEqual([{ name: 'Reading', layout: one }]);
  });
});
