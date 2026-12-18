import { describe, expect, it } from 'vite-plus/test';
import { charactersOf, TYPE_AHEAD_MS, typeAhead, typedMatch } from '../app/tree/type-ahead.ts';

const NAMES = ['Draft', 'Scene', 'Second', 'Draft notes', 'sketch'];

describe('type-ahead', () => {
  it('goes from a row to the next name starting with a letter, round to the first', () => {
    expect(typedMatch(NAMES, 's', 0)).toBe(1);
    expect(typedMatch(NAMES, 'S', 1)).toBe(2);
    expect(typedMatch(NAMES, 's', 4)).toBe(1);
    expect(typedMatch(NAMES, 'd', 3)).toBe(0);
    expect(typedMatch(NAMES, 'x', 0)).toBeUndefined();
  });

  it('stays on a name that still starts with a longer search, and goes on to one that does', () => {
    expect(typedMatch(NAMES, 'sc', 1)).toBe(1);
    expect(typedMatch(NAMES, 'se', 1)).toBe(2);
    expect(typedMatch(NAMES, 'draft n', 0)).toBe(3);
  });

  it('goes on through the names with a letter typed over and over', () => {
    expect(typedMatch(NAMES, 'ss', 1)).toBe(2);
    expect(typedMatch(NAMES, 'sss', 2)).toBe(4);
  });

  it('adds letters typed close together, and starts again after a pause', () => {
    let time = 0;
    const typed = typeAhead(() => time);
    expect(typed.going()).toBe(false);
    expect(typed.add('s')).toBe('s');
    time += TYPE_AHEAD_MS;
    expect(typed.going()).toBe(true);
    expect(typed.add('e')).toBe('se');
    time += TYPE_AHEAD_MS + 1;
    expect(typed.going()).toBe(false);
    expect(typed.add('d')).toBe('d');
  });

  it('counts an emoji or an accented letter as one character', () => {
    expect(charactersOf('e\u0301🙂a')).toEqual(['e\u0301', '🙂', 'a']);
    expect(typedMatch(['a', '🙂🙂 smile'], '🙂🙂', 0)).toBe(1);
  });

  it('goes by the real clock unless given one', () => {
    const typed = typeAhead();
    expect(typed.add('a')).toBe('a');
    expect(typed.add('b')).toBe('ab');
  });
});
