/**
 * A form drawn as rows, as a box of the node editor holds one: each field is one line, its label
 * beside its control. The field's description is its tooltip, not a line under the label. A row can
 * carry marks, and can say why the person can't change it.
 */
import type { ControlElement, Layout } from '@jsonforms/core';
import { computed } from 'vue';
import type { ComputedRef, InjectionKey, Ref } from 'vue';

/**
 * What a mark says: its word, why the thing it marks carries it, and how much it matters.
 *
 * @public
 */
export interface Mark {
  /** The word that shows, such as "ignored". */
  label: string;
  /** Why it carries the mark, in sentences, as the mark's tooltip says it. */
  reason: string;
  colour: 'error' | 'warning' | 'info';
  /** Whether a choice of a list says it at all times, also while the app asks for no marks. */
  always?: boolean;
}

/** The colours of the marks, from the one that matters most. */
const COLOURS: Mark['colour'][] = ['error', 'warning', 'info'];

/** The one mark that stands for several: its word and colour are the worst one's. */
export function worstOf(marks: readonly Mark[]): Mark | undefined {
  const [worst] = marks.toSorted(
    (one, other) => COLOURS.indexOf(one.colour) - COLOURS.indexOf(other.colour),
  );
  return worst && { ...worst, reason: marks.map(({ reason }) => reason).join('\n') };
}

/** Whether two values are the same, or hold the same. */
export const isSame = (one: unknown, other: unknown) =>
  one === other || JSON.stringify(one) === JSON.stringify(other);

/**
 * A computed value that stays the object it was while a new one holds the same. So a change in one
 * row draws that row again, and not the others.
 */
export function useKept<Value>(getter: () => Value): ComputedRef<Value> {
  return computed((before?: Value) => {
    const now = getter();
    return before !== undefined && isSame(before, now) ? before : now;
  });
}

/**
 * The value of a choice that the person can't pick, and why.
 *
 * @public
 */
export type ClosedChoice = [value: unknown, reason: string];

/** What a row shows besides its field. */
export interface RowLook {
  /** The marks of the row at the value that it has. */
  marks: Mark[];
  /** The marks of each choice of the row's list, after the choice's value. */
  choices: [value: unknown, marks: Mark[]][];
  /** Why the person can't pick each choice of the row's list that they can't, after its value. */
  closed: ClosedChoice[];
  /** Why the person can't change the row, where they can't. */
  unavailable: string | undefined;
}

/** The look of each row of the form around it, by the field's name and the value it has. */
export const rowLooksKey: InjectionKey<(name: string, value: unknown) => RowLook> =
  Symbol('magicians-row-looks');

/** Tells of a value of the form around a row, as the row goes away and JSON Forms hears no more. */
export const rowTellKey: InjectionKey<(name: string, value: unknown) => void> =
  Symbol('magicians-row-tell');

/** What a press on a row that only shows a text does, on a page that takes one. */
export interface RowPress {
  /** What the press does, as the row's tooltip says it. A row with nothing to say takes none. */
  says: (name: string) => string | undefined;
  /** Takes the press on the row of this name. */
  run: (name: string) => void;
  /** The row that Enter takes from the search of the form, which shows marked. */
  next: () => string | undefined;
}

/** What a press on each text row of the form around it does. With none, a text row takes no press. */
export const rowPressKey: InjectionKey<RowPress> = Symbol('magicians-row-press');

/** What the row around a control gives it. */
export interface Row {
  /** The field's name. */
  label: string;
  /** What the row says: its name, its value and what it changes. */
  says: string;
  mark: Mark | undefined;
  /** The choices of the row's list that the person can't pick, each with why. */
  closed: ClosedChoice[];
  /** A line that always shows under the label, from the `note` of the control's options. */
  note: string | undefined;
  /** The row's value as a text, where the row only shows it. */
  fact: string | undefined;
  /** The name of the row, by which a press on it goes, where it takes one. */
  presses: string | undefined;
}

/** The row that a control draws in, where its form draws rows. */
export const rowKey: InjectionKey<Readonly<Ref<Row>>> = Symbol('magicians-row');

/** A form of rows, one for each control, in this many columns. */
export const rowsOf = (controls: ControlElement[], columns: number): Layout => ({
  type: 'VerticalLayout',
  elements: controls.map((control) => ({
    ...control,
    options: { ...control.options, row: true },
  })),
  options: { rows: columns },
});

/** The start of the scope of each row, which is one property of the form's schema. */
const PROPERTY = '#/properties/';

/** The property that a control's scope names. */
export const nameOf = ({ scope }: ControlElement) => scope.slice(PROPERTY.length);

/** The control of one property. */
export const controlOf = (name: string): ControlElement => ({
  type: 'Control',
  scope: `${PROPERTY}${name}`,
});
