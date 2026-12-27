/**
 * The rows of a box's form: under which heading each one sits, which differ from their defaults,
 * and which marks they carry.
 */
import type { ControlElement, GroupLayout, Layout, UISchemaElement } from '@jsonforms/core';
import { controlOf, isSame, nameOf } from '../jsonforms/row.ts';
import type { Mark, RowLook } from '../jsonforms/row.ts';
import type { EditorNode, NodeSettings, SettingOption } from './types.ts';

/** One heading of a form, with its rows. The rows under no heading have no label. */
export interface Heading {
  label: string | undefined;
  controls: ControlElement[];
}

const isGroup = (element: UISchemaElement): element is GroupLayout => element.type === 'Group';
const isControl = (element: UISchemaElement): element is ControlElement =>
  element.type === 'Control';
const isLayout = (element: UISchemaElement): element is Layout => 'elements' in element;
/** Every row in a part of the form, in order. */
function controlsIn(element: UISchemaElement): ControlElement[] {
  if (isControl(element)) {
    return [element];
  }
  return isLayout(element) ? element.elements.flatMap(controlsIn) : [];
}

/** The number that JSON Forms gives a second field of one property, after its path. */
const SECOND = /^\d*$/;

/** The field of a row that a form draws, by the row's property, or none where it draws none. */
export function fieldOf(form: HTMLElement, name: string): HTMLElement | undefined {
  const path = `#/properties/${name}`;
  return Array.from(form.querySelectorAll<HTMLElement>('input, select, textarea, button')).find(
    ({ id }) => id.startsWith(path) && SECOND.test(id.slice(path.length)),
  );
}

/** The headings of a form in order, after the rows that no heading holds. */
export function headingsOf({ schema, uischema }: NodeSettings): Heading[] {
  if (uischema === undefined) {
    return [{ label: undefined, controls: Object.keys(schema.properties!).map(controlOf) }];
  }
  const loose = uischema.elements.filter((element) => !isGroup(element)).flatMap(controlsIn);
  return [
    ...(loose.length > 0 ? [{ label: undefined, controls: loose }] : []),
    ...uischema.elements.filter(isGroup).map((group) => ({
      label: group.label ?? '',
      controls: controlsIn(group),
    })),
  ];
}

/** The value of each row, with its default where it has no value. */
export function filled({ schema, data }: NodeSettings): Record<string, unknown> {
  const defaults = Object.entries(schema.properties!)
    .filter(([, own]) => own.default !== undefined)
    .map(([name, own]) => [name, own.default] as const);
  const given = Object.entries(data).filter(([, value]) => value !== undefined);
  return { ...Object.fromEntries(defaults), ...Object.fromEntries(given) };
}

/** The rows whose values differ from their defaults, by name. A row with no default never does. */
export function changedIn(settings: NodeSettings): string[] {
  const data = filled(settings);
  return Object.entries(settings.schema.properties!)
    .filter(([name, own]) => own.default !== undefined && !isSame(data[name], own.default))
    .map(([name]) => name);
}

/** The headings with the rows that a search finds, or every row where no search stands. */
export function foundIn(headings: Heading[], { search }: NodeSettings, words: string): Heading[] {
  const wanted = words.trim().toLowerCase();
  if (search === undefined || wanted === '') {
    return headings;
  }
  return headings.map(({ label, controls }) => ({
    label,
    controls: controls.filter((control) =>
      search.texts[nameOf(control)]?.toLowerCase().includes(wanted),
    ),
  }));
}

/** The form as its box lists it: the changed rows, and each heading with the rest of its rows. */
export function partsOf(headings: Heading[], changed: readonly string[]) {
  const differs = (control: ControlElement) => changed.includes(nameOf(control));
  return {
    changed: headings.flatMap(({ controls }) => controls.filter(differs)),
    rest: headings
      .map(({ label, controls }) => ({
        label,
        controls: controls.filter((control) => !differs(control)),
      }))
      .filter(({ controls }) => controls.length > 0),
  };
}

/** Headings shared out over columns: the first half in the first, and so on. */
export function inColumns(headings: Heading[], columns: number): Heading[][] {
  const each = Math.ceil(headings.length / columns);
  return Array.from({ length: columns }, (_, at) => headings.slice(at * each, (at + 1) * each));
}

/** An option that carries a mark. */
export type MarkedOption = SettingOption & { mark: Mark };
const isMarked = (option: SettingOption): option is MarkedOption => option.mark !== undefined;

/** Each option once, by its id. */
const once = <Option extends SettingOption>(options: Option[]): Option[] => [
  ...new Map(options.map((option) => [option.id, option])).values(),
];

/** The options with a mark that these rows of a form set, or that all its rows do. */
export const markedIn = ({ options = {} }: NodeSettings, names = Object.keys(options)) =>
  once(names.flatMap((name) => options[name] ?? []).filter(isMarked));

/**
 * What a row shows at a value: its marks, while `marked` asks for them, and why it, or a choice of
 * it, is off. A choice shows a mark that always shows, with or without `marked`.
 */
export function lookOf(
  { options = {}, unavailable = {}, unavailableChoices = {} }: NodeSettings,
  marked: boolean,
  name: string,
  value: unknown,
): RowLook {
  const all = (options[name] ?? []).filter(isMarked);
  const own = marked ? all : [];
  const choices = new Map<unknown, Mark[]>();
  for (const { choices: its = [], mark } of all.filter(
    ({ mark: { always } }) => marked || always,
  )) {
    for (const choice of its) {
      choices.set(choice, [...(choices.get(choice) ?? []), mark]);
    }
  }
  return {
    marks: own
      .filter(({ choices: its }) => its === undefined || its.includes(value))
      .map(({ mark }) => mark),
    choices: [...choices],
    closed: (unavailableChoices[name] ?? []).map(({ choice, reason }) => [choice, reason]),
    unavailable: unavailable[name],
  };
}

/** The settings of a node, and those of its rows. */
const settingsOf = ({ settings, rows = [] }: EditorNode): NodeSettings[] =>
  [settings, ...rows.map((row) => row.settings)].filter((each) => each !== undefined);

/** The options with a mark that a node sets, with those of its rows. */
export const markedOf = (node: EditorNode) =>
  once(settingsOf(node).flatMap((settings) => markedIn(settings)));

/** How many options the count of a box names in its tooltip. */
const NAMED = 14;

/**
 * What a count of marks says in full: how many options carry each mark, and then each option with
 * why, up to `most` of them.
 */
export function saysOf(options: MarkedOption[], most = NAMED): string {
  const counts = new Map<string, number>();
  for (const { mark } of options) {
    counts.set(mark.label, (counts.get(mark.label) ?? 0) + 1);
  }
  const more = options.length - most;
  return [
    [...counts].map(([label, count]) => `${count} ${label}`).join(', '),
    ...options.slice(0, most).map(({ label, mark }) => `${label}: ${mark.label}. ${mark.reason}`),
    ...(more > 0 ? [`And ${more} more`] : []),
  ].join('\n');
}

/** Every option that the nodes of a network set, its groups' nodes included. */
const optionsOf = (nodes: EditorNode[]): SettingOption[] =>
  nodes.flatMap((node) => [
    ...settingsOf(node).flatMap(({ options = {} }) => Object.values(options).flat()),
    ...optionsOf(node.nodes ?? []),
  ]);

/** How many options a whole network sets, and how many of them carry a mark. Each counts once. */
export function countMarks(nodes: EditorNode[]): { marked: number; options: number } {
  const options = optionsOf(nodes);
  return { marked: once(options.filter(isMarked)).length, options: once(options).length };
}
