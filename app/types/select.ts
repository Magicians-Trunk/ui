/** A choice of a MagiciansSelect. */
export interface MagiciansSelectItem {
  label: string;
  value: string;
  /** Why the person cannot choose it now, when they cannot. */
  unavailable?: string;
  /**
   * What to know before a choice of it, when the person can choose it. `unavailable` wins over it.
   */
  note?: string;
  /** Shown in grey italic, chosen or in the list: a value that follows from elsewhere. */
  dimmed?: boolean;
  /**
   * A CSS colour, shown as a dot before its label in the list and before the value when the person
   * chooses it. The dot has no name of its own, so the label still says which choice it is.
   */
  swatch?: string;
}
