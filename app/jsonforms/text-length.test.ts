import type { JsonSchema, UISchemaElement } from '@jsonforms/core';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansJsonForms from '../app/components/MagiciansJsonForms.vue';
import {
  ajvWithTextLengths,
  lengthProblem,
  textLengthFrom,
  textLengthKeyword,
  textLengthOf,
} from '../app/jsonforms/text-length.ts';
import { textCountsKey } from '../app/utils/text-counts.ts';

/** Counts what a person sees as one character (a grapheme), trimmed, as a SERVICE might. */
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const seen = (text: string) => [...graphemes.segment(text.trim())].length;
const counts = { seen };
/** One grapheme in five code points: a family of three, joined by zero-width joiners. */
const family = '\u{1F468}\u{200D}\u{1F469}\u{200D}\u{1F467}';
const length = { count: 'seen', min: 1, max: 3 };

const entry = { type: 'string' as const, [textLengthKeyword]: length };
const schema: JsonSchema = { type: 'object', properties: { entry } };
const uischema: UISchemaElement = {
  type: 'Control',
  scope: '#/properties/entry',
  label: 'Entry',
};

async function mountForm(
  text: string,
  provided: Record<string, (text: string) => number> = counts,
) {
  const mounted = await mountSuspended(MagiciansJsonForms, {
    props: { schema, uischema, data: { entry: text } },
    global: { provide: { [textCountsKey]: provided } },
  });
  const reason = () => mounted.emitted<[string | undefined]>('update:reason')?.at(-1)?.[0];
  return { mounted, reason };
}

describe('a text field with an x-trunk-length', () => {
  it("counts with the app's own count, and takes what fits", async () => {
    const { mounted, reason } = await mountForm(family.repeat(3));
    expect(mounted.text()).toContain('3 / 3');
    expect(reason()).toBeUndefined();
  });

  it('refuses one more, and says why in the reason and under the field', async () => {
    const { mounted, reason } = await mountForm(family.repeat(4));
    expect(mounted.text()).toContain('4 / 3');
    expect(reason()).toBe('Up to 3 characters');
    expect(mounted.text()).toContain('Up to 3 characters');
  });

  it('refuses spaces alone, which the count leaves out', async () => {
    const { reason } = await mountForm('   ');
    expect(reason()).toBe('At least 1 character');
  });

  it('shows no count, and refuses, when the app has no count of that name', async () => {
    const { mounted, reason } = await mountForm('a', {});
    expect(mounted.text()).not.toContain('/ 3');
    expect(reason()).toBe('The Trunk cannot count this field');
  });
});

describe('textLengthOf()', () => {
  it('reads a keyword with every part, and nothing else', () => {
    expect(textLengthOf(entry)).toEqual(length);
    expect(textLengthOf({ type: 'string' })).toBeUndefined();
    for (const rule of ['seen', { ...length, min: '1' }, { ...length, count: 2 }]) {
      expect(textLengthFrom(rule)).toBeUndefined();
    }
  });
});

describe('lengthProblem()', () => {
  it('says how many characters a text needs, in the plural past one', () => {
    expect(lengthProblem({ count: 'seen', min: 2, max: 3 }, 'a', counts)).toBe(
      'At least 2 characters',
    );
  });
});

describe('ajvWithTextLengths()', () => {
  it('refuses a text whose keyword lacks a part, since it cannot count it', () => {
    const check = ajvWithTextLengths(counts).compile({
      type: 'string',
      [textLengthKeyword]: { count: 'seen' },
    });
    expect(check('a')).toBe(false);
    expect(check.errors?.[0]?.message).toBe('The Trunk cannot count this field');
  });
});
