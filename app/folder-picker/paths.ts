/** What parts the folders of `path`: a backslash in a Windows path, and else a slash. */
const separatorOf = (path: string) => (/^(?:[a-z]:)?\\/i.test(path) ? '\\' : '/');

/** The path of `name` inside `folder`. */
export function joinPath(folder: string, name: string) {
  const separator = separatorOf(folder);
  return folder.endsWith(separator) ? `${folder}${name}` : `${folder}${separator}${name}`;
}

/** The folder that holds `path`. The folder at the top of a disk keeps its separator (`C:\`). */
export function parentOf(path: string) {
  const separator = separatorOf(path);
  const parent = path.slice(0, path.lastIndexOf(separator));
  return /^(?:[a-z]:)?$/i.test(parent) ? `${parent}${separator}` : parent;
}

/** The names of the folders from `root` down to `path`. */
export const namesBelow = (root: string, path: string) =>
  path.slice(root.length).split(separatorOf(root)).filter(Boolean);
