/** A tree's rows, as a tree of items shows them: GrimSpec's binder, Help's, and a docs site's pages. */

/** What a tree shows of an item: its id, and the items it holds. */
export interface TreeItem<T> {
  id: string;
  children: T[];
}

/** An item as the tree shows it: how deep, where among the items beside it, and what shows under it. */
export interface Row<T extends TreeItem<T>> {
  item: T;
  depth: number;
  parent?: Row<T> | undefined;
  place: number;
  beside: number;
  shown: Row<T>[];
}

/** A row as the tree's user draws it: whether it is selected, and whether the window shows it. */
export interface DrawnRow<T extends TreeItem<T>> {
  row: Row<T>;
  selected: boolean;
  current: boolean;
}

/** Items as rows, each open one holding the rows of what it holds. */
export function rowsOf<T extends TreeItem<T>>(
  items: T[],
  open: (row: Row<T>) => boolean,
  depth = 0,
  parent?: Row<T>,
): Row<T>[] {
  return items.map((item, at) => {
    const row: Row<T> = { item, depth, parent, place: at + 1, beside: items.length, shown: [] };
    if (open(row)) {
      row.shown = rowsOf(item.children, open, depth + 1, row);
    }
    return row;
  });
}

/** Every row showing, top to bottom. */
export function flatRows<T extends TreeItem<T>>(branch: Row<T>[]): Row<T>[] {
  return branch.flatMap((row) => [row, ...flatRows(row.shown)]);
}

/** Whether a row shows as another does: the same item in the same place, with the same rows under it. */
const showsAs = <T extends TreeItem<T>>(one: Row<T>, other: Row<T> | undefined): boolean =>
  one.item === other?.item &&
  one.depth === other.depth &&
  one.place === other.place &&
  one.beside === other.beside &&
  one.shown.length === other.shown.length &&
  one.shown.every((row, at) => showsAs(row, other.shown[at]));

/**
 * Rows made anew, with each row of before that shows the same, so the tree draws only the others
 * again.
 *
 * @param was - The rows of before. A row that stays takes the new row that holds it as its parent.
 * @param now - The rows made anew.
 * @returns The rows of before where every one shows the same, or else the new ones, with those of
 *   before that stay among them.
 */
export function keptRows<T extends TreeItem<T>>(was: Row<T>[], now: Row<T>[]): Row<T>[] {
  const before = new Map(was.map((row) => [row.item.id, row]));
  const rows = now.map((row) => {
    const had = before.get(row.item.id);
    if (had && showsAs(row, had)) {
      had.parent = row.parent;
      return had;
    }
    row.shown = keptRows(had?.shown ?? [], row.shown);
    return row;
  });
  return rows.length === was.length && rows.every((row, at) => row === was[at]) ? was : rows;
}
