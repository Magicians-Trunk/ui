/** A layout in the row of the title bar (`MagiciansLayoutRow`). */
export interface RowLayout {
  id: string;
  /** Its name, beside its icon while the bar has the room, and its accessible name. */
  label: string;
  icon: string;
  /** What a press of it does now, as its tooltip. */
  says: string;
  /** Why the person can't go to it now, if they can't. */
  reason?: string | undefined;
}
