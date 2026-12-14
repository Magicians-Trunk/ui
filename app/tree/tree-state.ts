/** What a tree's rows read of the tree around them, which its rows take from it, not from each other. */
import type { InjectionKey } from 'vue';

/**
 * The state that a tree's rows read, each for its own item: the items selected, the item the window
 * shows, and the one row that Tab stops on. A change of it draws again only the rows whose own state
 * it changes.
 */
export interface TreeState {
  readonly selected: ReadonlySet<string>;
  readonly showing: string | undefined;
  readonly tabStop: string | undefined;
}

/** How a tree gives its state to its rows, however deep. */
export const treeStateKey: InjectionKey<TreeState> = Symbol('magicians-tree-state');
