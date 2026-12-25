import { createAjv } from '@jsonforms/core';
import type { TextCount } from './text-counts.ts';

/**
 * The JSON Schema keyword for a text's length as its SERVICE counts it, in place of `maxLength`,
 * which counts code points. `count` names the count that the app provides (see: textCountsKey),
 * and the text holds `min` to `max` of what it counts.
 */
export const textLengthKeyword = 'x-trunk-length';

/** A field's `x-trunk-length`, as the code reads it. */
export interface TextLength {
  count: string;
  min: number;
  max: number;
}

/** An `x-trunk-length` as written, or nothing when it lacks a part. */
export function textLengthFrom(rule: unknown): TextLength | undefined {
  if (typeof rule !== 'object' || rule === null) {
    return undefined;
  }
  const count: unknown = Reflect.get(rule, 'count');
  const min: unknown = Reflect.get(rule, 'min');
  const max: unknown = Reflect.get(rule, 'max');
  return typeof count === 'string' && typeof min === 'number' && typeof max === 'number'
    ? { count, min, max }
    : undefined;
}

/** A field's `x-trunk-length`, or nothing when it has none, or one that lacks a part. */
export function textLengthOf(schema: object): TextLength | undefined {
  return textLengthFrom(Reflect.get(schema, textLengthKeyword));
}

/** So many characters, in words. */
const characters = (count: number) => `${count} ${count === 1 ? 'character' : 'characters'}`;

/** What a text that is too long may hold. */
export const upTo = (max: number) => `Up to ${characters(max)}`;

/** What a text that is too short needs. */
export const atLeast = (min: number) => `At least ${characters(min)}`;

/** Why a text whose length the app has no count for does not fit. */
const CANNOT_COUNT = 'The Trunk cannot count this field';

/** Why `text` does not fit its length, in the person's words, or nothing when it fits. */
export function lengthProblem(
  { count, min, max }: TextLength,
  text: string,
  counts: Record<string, TextCount>,
): string | undefined {
  const length = counts[count]?.(text);
  if (length === undefined) {
    return CANNOT_COUNT;
  }
  if (length > max) {
    return upTo(max);
  }
  if (length < min) {
    return atLeast(min);
  }
  return undefined;
}

type Ajv = ReturnType<typeof createAjv>;

/**
 * JSON Forms' own Ajv, which also checks each `x-trunk-length` with the app's `counts`. Its error's
 * message is the person's words, which the form's reason shows.
 */
export function ajvWithTextLengths(counts: Record<string, TextCount>): Ajv {
  const ajv = createAjv();
  function check(rule: unknown, text: string) {
    const length = textLengthFrom(rule);
    const problem = length ? lengthProblem(length, text, counts) : CANNOT_COUNT;
    check.errors =
      problem === undefined ? [] : [{ keyword: textLengthKeyword, message: problem, params: {} }];
    return problem === undefined;
  }
  check.errors = [] as { keyword: string; message: string; params: Record<string, never> }[];
  ajv.addKeyword({ keyword: textLengthKeyword, type: 'string', errors: true, validate: check });
  return ajv;
}
