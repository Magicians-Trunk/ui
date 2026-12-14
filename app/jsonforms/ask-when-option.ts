import { inputFrom } from './from-query.ts';

/**
 * A field's `askWhen` option, without Vue: the wizard screens and the `trunk-<name>` CLI both read
 * it here. `query` names a read-only query that answers `{ needed: false }` or
 * `{ needed: true, reason }`. `from` names the fields that are its input, and `checking` what the
 * wizard says while it runs.
 */
export interface AskWhen {
  query: string;
  from: string[];
  checking: string;
}

/**
 * Whether the form asks for a field: not yet or not at all, while its check runs, or yes, and why.
 */
export type Asking =
  | { state: 'not-asked' | 'checking'; reason?: undefined }
  | { state: 'asked'; reason: string };

/** Why the form asks for a field anyway when its `askWhen` option lacks a part. */
export const askWhenInvalid =
  'The Trunk asks for this, because it could not tell whether it is needed.';

const text = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined);

/** The `askWhen` option as written, or nothing when it lacks a query, fields or checking words. */
export function askWhenOf(option: unknown): AskWhen | undefined {
  if (typeof option !== 'object' || option === null) {
    return undefined;
  }
  const query = text(Reflect.get(option, 'query'));
  const from: unknown = Reflect.get(option, 'from');
  const checking = text(Reflect.get(option, 'checking'));
  if (query === undefined || checking === undefined || !Array.isArray(from)) {
    return undefined;
  }
  const fields = from.filter((name) => typeof name === 'string');
  return fields.length > 0 && fields.length === from.length
    ? { query, from: fields, checking }
    : undefined;
}

/** The query's input from the form's values, once every field it reads has one. */
export function askWhenInput({ from }: AskWhen, values: Record<string, unknown>) {
  return inputFrom(from, values);
}

/**
 * What the field's query answered, as whether the form asks for the field. An answer it cannot
 * read asks for it.
 */
export function askingOf(answer: unknown, _query: string): Asking {
  const needed: unknown =
    typeof answer === 'object' && answer !== null ? Reflect.get(answer, 'needed') : undefined;
  if (needed === false) {
    return { state: 'not-asked' };
  }
  const reason = needed === true ? text(Reflect.get(Object(answer), 'reason')) : undefined;
  return {
    state: 'asked',
    reason: reason ?? 'The Trunk asks for this, because it could not tell whether it is needed.',
  };
}
