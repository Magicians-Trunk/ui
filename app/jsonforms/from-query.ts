/**
 * The wizard options that read a query's answer, without Vue: the wizard screens and the
 * `trunk-<name>` CLI both read them here. Each names a read-only query of the SERVICE, and `from`
 * names the form's fields that are its input.
 */

/**
 * A field's `choicesFrom` option: the field is a choice of the rows that `query` lists. Each row's
 * `value` field is what the field takes, and its `label` field, when the option names one, is
 * what the person reads.
 */
export interface ChoicesFrom {
  query: string;
  from: string[];
  value: string;
  label?: string;
}

/**
 * A Label's `factFrom` option: the Label is a fact of the form, its text and the `fact` field of
 * what `query` answers. `checking` is what the wizard says while the query runs.
 */
export interface FactFrom {
  query: string;
  from: string[];
  fact: string;
  checking: string;
}

/** One choice: what the field takes, and what the person reads. */
export interface Choice {
  value: string;
  label: string;
}

/** A part of an option or an answer as text, or nothing when it is empty or no text. */
export const text = (value: unknown) =>
  typeof value === 'string' && value !== '' ? value : undefined;
const field = (option: object, name: string) => text(Reflect.get(option, name));

/** The `from` part as written: field names, at least one, or nothing. */
function fieldsOf(option: object): string[] | undefined {
  const from: unknown = Reflect.get(option, 'from');
  if (!Array.isArray(from) || from.length === 0) {
    return undefined;
  }
  const names = from.filter((name) => typeof name === 'string');
  return names.length === from.length ? names : undefined;
}

/** The `choicesFrom` option as written, or nothing when it lacks a part. */
export function choicesFromOf(option: unknown): ChoicesFrom | undefined {
  if (typeof option !== 'object' || option === null) {
    return undefined;
  }
  const query = field(option, 'query');
  const from = fieldsOf(option);
  const value = field(option, 'value');
  const label = field(option, 'label');
  if (query === undefined || from === undefined || value === undefined) {
    return undefined;
  }
  return { query, from, value, ...(label !== undefined && { label }) };
}

/** The `factFrom` option as written, or nothing when it lacks a part. */
export function factFromOf(option: unknown): FactFrom | undefined {
  if (typeof option !== 'object' || option === null) {
    return undefined;
  }
  const query = field(option, 'query');
  const from = fieldsOf(option);
  const fact = field(option, 'fact');
  const checking = field(option, 'checking');
  return query && from && fact && checking ? { query, from, fact, checking } : undefined;
}

/** The query's input from the form's values, once every field it reads has one. */
export function inputFrom(from: string[], values: Record<string, unknown>) {
  const entries = from.map((name) => [name, values[name]] as const);
  return entries.every(([, value]) => value !== undefined)
    ? Object.fromEntries(entries)
    : undefined;
}

/** A string or a number in an answer, as text, or nothing. */
function shown(row: unknown, name: string): string | undefined {
  if (typeof row !== 'object' || row === null) {
    return undefined;
  }
  const value: unknown = Reflect.get(row, name);
  return typeof value === 'number' ? String(value) : text(value);
}

/**
 * The choices in a query's answer: each row whose value is text. An answer that is no list has
 * none.
 */
export function choicesOf(answer: unknown, rule: ChoicesFrom): Choice[] {
  if (!Array.isArray(answer)) {
    return [];
  }
  return answer.flatMap((row: unknown) => {
    const value =
      typeof row === 'object' && row !== null ? text(Reflect.get(row, rule.value)) : undefined;
    if (value === undefined) {
      return [];
    }
    return [{ value, label: (rule.label && shown(row, rule.label)) ?? value }];
  });
}

/** The fact in a query's answer, or nothing when the answer has none. */
export const factOf = (answer: unknown, { fact }: FactFrom) => shown(answer, fact);

/** Why a field with no choices to offer is typed in, by the field's label. */
export const noChoices = (label: string) => `There is no ${label} to choose from. Type one.`;

/** What a fact shows before the fields its query reads have values. */
export const FILL_IN_FIRST = 'Fill in the fields above first';

/** What a fact shows when the query's answer does not hold it. */
export const NO_FACT = 'The SERVICE did not say';
