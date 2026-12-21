/** What the editor says of a move, on the line at its foot, which a screen reader hears. */

/** The person lifted a node or a row, with the keys or with the pointer. */
export const saysLifted = (label: string, keys: boolean) =>
  keys
    ? `Lifted ${label}. The arrow keys move it, Space puts it down, and Escape takes it back.`
    : `Lifted ${label}. Escape takes it back.`;

/** Where the node or the row would land. */
export const saysPlace = (label: string, place: string) => `${label}: ${place}`;

/** The person put it down at a new place. */
export const saysMoved = (label: string, place: string) => `Moved ${label}: ${place}`;

/** The person put it down where it was. */
export const saysStayed = (label: string) => `${label} stays where it was.`;

/** It went back, as the person took it back, or for the reason given. */
export const saysTakenBack = (label: string, why?: string) =>
  [`Took ${label} back to where it was.`, why].filter(Boolean).join(' ');
