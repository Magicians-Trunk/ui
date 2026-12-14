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
