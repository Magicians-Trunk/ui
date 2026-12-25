/** A button's tooltip, with the keys of its command after it where the app gives them. */
export const saysKeys = (says: string, keys: string | undefined) =>
  keys === undefined ? says : `${says} (${keys})`;
