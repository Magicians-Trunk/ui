/**
 * Type-ahead in a list: typing a name's first letters goes to it, as a macOS outline view and the
 * WAI-ARIA tree pattern both do. Letters typed close together add up to one search. After a
 * pause the next letter starts a new one, and the same letter typed again goes on to the next name.
 */

/**
 * How long letters keep adding to one search: a second, as the menus here go by (Reka's
 * typeahead, under Nuxt UI).
 */
export const TYPE_AHEAD_MS = 1000;

/** Splits text into the characters a person sees. */
const SEGMENTER = new Intl.Segmenter();

/** The characters a person sees in some text, an emoji or an accented letter each one. */
export const charactersOf = (text: string) =>
  Array.from(SEGMENTER.segment(text), ({ segment }) => segment);

/** What the person typed so far, by the clock's time of each letter. */
export function typeAhead(now: () => number = Date.now) {
  let search = '';
  let last = Number.NEGATIVE_INFINITY;
  const going = () => search !== '' && now() - last <= TYPE_AHEAD_MS;
  return {
    /** Whether a search is under way, so a space typed is part of it. */
    going,
    /** Adds a letter, and starts a new search after a pause, and gives the search. */
    add(letter: string) {
      search = going() ? search + letter : letter;
      last = now();
      return search;
    },
  };
}

/**
 * The place of the name a search goes to, from the one at `at`: that one again while it still
 * matches a longer search, or else the next to start with it, round from the last to the first.
 * A letter typed over and over looks for that letter alone, and goes on through the names with it.
 */
export function typedMatch(names: readonly string[], search: string, at: number) {
  const letters = charactersOf(search.toLocaleLowerCase());
  const repeated = letters.every((letter) => letter === letters[0]);
  const looked = repeated ? letters[0]! : letters.join('');
  const from = looked.length === 1 ? 1 : 0;
  const order = names.map((_, step) => (at + from + step) % names.length);
  return order.find((place) => names[place]!.toLocaleLowerCase().startsWith(looked));
}
