/** What parts the folders of `path`: a backslash in a Windows path, and else a slash. */
const separatorOf = (path: string) => (/^(?:[a-z]:)?\\/i.test(path) ? '\\' : '/');

/** The path of `name` inside `folder`. */
export function joinPath(folder: string, name: string) {
  const separator = separatorOf(folder);
  return folder.endsWith(separator) ? `${folder}${name}` : `${folder}${separator}${name}`;
}

/** The top of a path: `/`, a disk (`C:\`) or a folder that a server shares (`\\nas\garden`). */
const top = /^(?:\/|[a-z]:[\\/]|\\\\[^\\]+\\[^\\]+)/i;

/** The folder that holds `path`. A top is in no other folder, so it holds itself. */
export function parentOf(path: string) {
  const topLength = path.length - path.replace(top, '').length;
  return path.slice(0, Math.max(topLength, path.lastIndexOf(separatorOf(path))));
}

/** The names of the folders from `root` down to `path`. */
export const namesBelow = (root: string, path: string) =>
  path.slice(root.length).split(separatorOf(root)).filter(Boolean);
