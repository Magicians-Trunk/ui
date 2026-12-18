import { onMounted, watch } from 'vue';
import type { Ref } from 'vue';
import { z } from 'zod';
import type { Row, TreeItem } from './rows.ts';
import { useState } from '#imports';

/** What the person folded and opened by hand, as session storage keeps it. */
const SavedFolds = z.object({ closed: z.array(z.string()), opened: z.array(z.string()) });

/** The folds a tree saved in session storage, or nothing when there are none or they can't be read. */
function savedFolds(key: string): z.infer<typeof SavedFolds> | undefined {
  try {
    const text = globalThis.sessionStorage.getItem(key);
    if (text === null) {
      return undefined;
    }
    const saved = SavedFolds.safeParse(JSON.parse(text));
    return saved.success ? saved.data : undefined;
  } catch {
    return undefined;
  }
}

/** Saves a tree's folds, where session storage takes them. */
function saveFolds(key: string, closed: Ref<Set<string>>, opened: Ref<Set<string>>): void {
  const folds = { closed: [...closed.value], opened: [...opened.value] };
  try {
    globalThis.sessionStorage.setItem(key, JSON.stringify(folds));
  } catch {
    // Storage that refuses, or that the browser turned off, keeps nothing: the tree still folds.
  }
}

/** The ids of `ids` that `others` does not hold. */
function without(ids: string[], others: Set<string>): string[] {
  return ids.filter((id) => !others.has(id));
}

/**
 * Takes back the folds a tree saved, then saves each change, once the page is in the browser. What
 * the page already folded or opened wins over what was saved.
 */
function keepInSession(key: string, closed: Ref<Set<string>>, opened: Ref<Set<string>>): void {
  onMounted(() => {
    const saved = savedFolds(key);
    if (saved) {
      closed.value = new Set([...without(saved.closed, opened.value), ...closed.value]);
      opened.value = new Set([...without(saved.opened, closed.value), ...opened.value]);
    }
    watch([closed, opened], () => saveFolds(key, closed, opened), { deep: true });
  });
}

/**
 * What is folded in a tree and what is open, kept for the whole window however the tree is shown,
 * so the tree and the window's commands fold it alike. A row deeper than `openDepth` starts folded,
 * and every row keeps what the person did to it. With `session`, the state also survives a reload,
 * in the browser's session storage. Where that storage is unavailable, or holds something else, the
 * tree still folds, and forgets at the reload.
 */
export function useTreeFolds(
  key: string,
  { openDepth, session = false }: { openDepth: number; session?: boolean },
) {
  const closed = useState(`${key}-closed`, () => new Set<string>());
  const opened = useState(`${key}-opened`, () => new Set<string>());
  if (session) {
    keepInSession(key, closed, opened);
  }

  /** Whether a row shows what it holds. */
  function open<T extends TreeItem<T>>({ item, depth }: Pick<Row<T>, 'item' | 'depth'>) {
    return !closed.value.has(item.id) && (depth < openDepth || opened.value.has(item.id));
  }

  /** Each item keeps its own state, so what is inside shows as it was when its folder opens again. */
  function unfold(id: string, now: boolean) {
    (now ? opened : closed).value.add(id);
    (now ? closed : opened).value.delete(id);
  }

  /** Folds a row that is open, and opens one that is folded. */
  function toggle<T extends TreeItem<T>>(row: Pick<Row<T>, 'item' | 'depth'>) {
    unfold(row.item.id, !open(row));
  }

  /**
   * Unfolds or folds an item and every group in it, however deep (L&L manual 6.3.5, Expanding and
   * Collapsing the Tree).
   */
  function foldAll<T extends TreeItem<T>>({ item }: Pick<Row<T>, 'item'>, now: boolean) {
    if (item.children.length === 0) {
      return;
    }
    unfold(item.id, now);
    for (const child of item.children) {
      foldAll({ item: child }, now);
    }
  }

  return {
    /** Whether a row shows what it holds. */
    open,
    /** Folds a row that is open, and opens one that is folded. */
    toggle,
    /** Opens an item, or folds it, and keeps that for the item. */
    unfold,
    /** Unfolds or folds an item and every group in it, however deep. */
    foldAll,
  };
}
