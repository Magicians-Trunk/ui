// @vitest-environment node
import { describe, expect, it } from 'vite-plus/test';
import {
  isLevel,
  levelTip,
  levels,
  mirroredPresentations,
  presentationFor,
} from '../app/utils/levels.ts';

describe('levels', () => {
  it('are four, simplest first', () => {
    expect(levels.map(({ id }) => id)).toEqual([
      'learning',
      'tinkering',
      'working',
      'professional',
    ]);
  });
});

describe('presentationFor()', () => {
  it('mirrors four levels to two presentations', () => {
    const shown = levels.map(({ id }) => presentationFor(id, mirroredPresentations));
    expect(shown).toEqual(['learning', 'learning', 'professional', 'professional']);
  });

  it('gives a level its own presentation once a screen declares it', () => {
    expect(presentationFor('tinkering', ['learning', 'tinkering', 'professional'])).toBe(
      'tinkering',
    );
  });

  it('takes the simpler of two equally near', () => {
    expect(presentationFor('working', ['tinkering', 'professional'])).toBe('tinkering');
  });

  it('shows the one presentation a screen has at every level', () => {
    expect(presentationFor('learning', ['professional'])).toBe('professional');
  });

  it('keeps the level for a screen with none', () => {
    expect(presentationFor('working', [])).toBe('working');
  });
});

describe('isLevel()', () => {
  it('knows the four', () => {
    expect(isLevel('working')).toBe(true);
    expect(isLevel('building')).toBe(false);
  });
});

describe('levelTip()', () => {
  it('says what a level shows, and when the page has one presentation', () => {
    expect(levelTip('learning', true)).toBe(
      'Learning: shows summaries, expanded lists and guided learn-mores.',
    );
    expect(levelTip('working', false)).toBe(
      "Working: shows each page's Professional presentation, until it has its own. This page looks the same at every level.",
    );
  });
});
