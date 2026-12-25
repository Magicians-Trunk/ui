/** Complexity levels: how a screen looks, never what a person can do on it. */

export const levelIds = ['learning', 'tinkering', 'working', 'professional'] as const;
/** One of the four levels, by its id. */
export type Level = (typeof levelIds)[number];

/**
 * The levels that a page does not offer, each with the page's reason, which the strip shows as the
 * level's tooltip and description. A page offers every level that is not in it.
 */
export type LevelsNotOffered = Readonly<Partial<Record<Level, string>>>;

/** Each level as the coloured strip shows it, simplest first, with what it shows. */
export const levels: { id: Level; label: string; shows: string }[] = [
  { id: 'learning', label: 'Learning', shows: 'summaries, expanded lists and guided learn-mores' },
  {
    id: 'tinkering',
    label: 'Tinkering',
    shows: "each page's Learning presentation, until it has its own",
  },
  {
    id: 'working',
    label: 'Working',
    shows: "each page's Professional presentation, until it has its own",
  },
  {
    id: 'professional',
    label: 'Professional',
    shows: "each app's most important things, with a link to the app",
  },
];

/** The level a screen starts at, until the person picks one for it. */
export const firstLevel: Level = 'learning';

/** The presentations a screen has when it declares none of its own: the mirror. */
export const mirroredPresentations: readonly Level[] = ['learning', 'professional'];

/** The `<meta>` name a screen declares its presentations with. */
export const levelsMeta = 'magicians-levels';
/** The attribute on `<html>` that tells a screen which presentation to show. */
export const levelAttribute = 'data-magicians-level';

/** Whether `value` is one of the four levels. */
export const isLevel = (value: string): value is Level =>
  (levelIds as readonly string[]).includes(value);

/**
 * The presentation a screen with `declared` presentations shows at `level`: its nearest, the
 * simpler on a tie. Tinkering falls to Learning and Working to Professional until a screen
 * declares them. So a level gets its own presentation with nothing more than its declaration.
 */
export function presentationFor(level: Level, declared: readonly Level[]): Level {
  const rank = (id: Level) => levelIds.indexOf(id);
  const distance = (id: Level) => Math.abs(rank(id) - rank(level));
  const [nearest = level] = declared.toSorted(
    (a, b) => distance(a) - distance(b) || rank(a) - rank(b),
  );
  return nearest;
}

/** A level's tooltip in the strip: what it shows, and whether this page follows it. */
export function levelTip(level: Level, pageFollows: boolean): string {
  const { label, shows } = levels[levelIds.indexOf(level)]!;
  const tip = `${label}: shows ${shows}.`;
  return pageFollows ? tip : `${tip} This page looks the same at every level.`;
}
