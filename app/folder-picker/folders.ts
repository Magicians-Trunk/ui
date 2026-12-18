/** A folder The Trunk can reach, as a folder listing names it. */
export interface FolderEntry {
  name: string;
  path: string;
  /** It holds a TRUNK CONFIG: it is a PROJECT folder. */
  project: boolean;
  /** Nothing is in it. */
  empty: boolean;
}

/** One folder's child folders, all inside `root`, the folder The Trunk shares with its cluster. */
export interface FolderListing {
  root: string;
  path: string;
  /** The folder above, unless this is the root. */
  parent?: string;
  folders: FolderEntry[];
}

/** Lists the folders in `path`, or the root's with none. It rejects with why a folder won't do. */
export type BrowseFolders = (path?: string) => Promise<FolderListing>;

/**
 * What the picker picks: `any` folder, the folder a `new` one goes in (`newName` names it), or a
 * `project` folder.
 */
export type FolderPick = 'any' | 'new' | 'project';

/** The desktop app's native folder dialog, when the page is inside the app. */
export interface NativeFolderDialog {
  /** Opens the dialog, and gives the folder that the person picked, or nothing when they cancel. */
  pickFolder: () => Promise<string | undefined>;
}
