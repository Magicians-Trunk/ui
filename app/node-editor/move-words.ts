/** What the editor says of a move, on the line at its foot, which a screen reader hears. */

/** The person lifted a node or a row, with a drag or with none. */
export const saysLifted = (label: string, dragged: boolean) =>
  dragged
    ? `Lifted ${label}. Escape takes it back.`
    : `Lifted ${label}. The arrow keys move it, Space or a press on a place puts it down, and Escape takes it back.`;

/** Where the node or the row would land, and why the app would refuse it there, where it would. */
export const saysPlace = (label: string, place: string, refused?: string) =>
  [`${label}: ${place}`, refused].filter(Boolean).join('. ');

/** The person put it down at a new place. */
export const saysMoved = (label: string, place: string) => `Moved ${label}: ${place}`;

/** The person put it down where it was. */
export const saysStayed = (label: string) => `${label} stays where it was.`;

/** It went back, as the person took it back, or for the reason given. */
export const saysTakenBack = (label: string, why?: string) =>
  [`Took ${label} back to where it was.`, why].filter(Boolean).join(' ');
