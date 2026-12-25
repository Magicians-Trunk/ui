import type { InjectionKey } from 'vue';

/** One row of a key and value field, as the person typed it. */
export interface Row {
  id: number;
  name: string;
  value: string;
}

/**
 * The rows that the person changed, by their field's path. The form keeps them, so they outlive
 * their control, which goes while another step shows.
 */
export const keptRowsKey: InjectionKey<Map<string, Row[]>> = Symbol('magicians-kept-rows');

/** `rows` with one more, whose id is its own. */
export const withRow = (rows: Row[], name = '', value = ''): Row[] => [
  ...rows,
  { id: Math.max(-1, ...rows.map(({ id }) => id)) + 1, name, value },
];

/** Why each row that the form's data can't hold stays out of it, by the row's id. */
export function rowProblems(rows: Row[]): Map<number, string> {
  const owners = new Map<string, number>();
  const found = new Map<number, string>();
  for (const [index, { id, name, value }] of rows.entries()) {
    const owner = owners.get(name);
    if (owner !== undefined) {
      found.set(id, `Value ${index + 1} needs another name: value ${owner} has the name ${name}`);
    } else if (name !== '') {
      owners.set(name, index + 1);
    } else if (value !== '') {
      found.set(id, `Value ${index + 1} needs a name`);
    }
  }
  return found;
}

/** The names and values that the form's data holds: each row with a name of its own. */
export function valuesOf(rows: Row[]): Record<string, string> {
  const problems = rowProblems(rows);
  return Object.fromEntries(
    rows
      .filter(({ id, name }) => name !== '' && !problems.has(id))
      .map(({ name, value }) => [name, value]),
  );
}

/** Whether `data` is what `rows` gave the form, and no other part of the page changed it. */
export function gave(rows: Row[], data: Record<string, unknown>) {
  const values = Object.entries(valuesOf(rows));
  return (
    values.length === Object.keys(data).length &&
    values.every(([name, value]) => data[name] === value)
  );
}
