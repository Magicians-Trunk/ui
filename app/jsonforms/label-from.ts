/**
 * A field's `labelFrom` option, without Vue. `query` names a read-only query that finds what the
 * field's value refers to. The field's value goes to the query as its `input` field, and the
 * query's answer names it in its `label` field.
 */
export interface LabelFrom {
  query: string;
  input: string;
  label: string;
}

const text = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined);

/** The `labelFrom` option as written, or nothing when it lacks a part. */
export function labelFromOf(option: unknown): LabelFrom | undefined {
  if (typeof option !== 'object' || option === null) {
    return undefined;
  }
  const query = text(Reflect.get(option, 'query'));
  const input = text(Reflect.get(option, 'input'));
  const label = text(Reflect.get(option, 'label'));
  return query && input && label ? { query, input, label } : undefined;
}

/** The label in a query's answer, or nothing when the answer has none. */
export function labelOf(answer: unknown, { label }: LabelFrom): string | undefined {
  return typeof answer === 'object' && answer !== null
    ? text(Reflect.get(answer, label))
    : undefined;
}
