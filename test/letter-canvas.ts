/** The width of one letter at a font size of 1, in the test's font. */
const LETTER = 0.5;

/** A canvas whose font draws every letter at one width. */
export class LetterCanvas {
  getContext() {
    return {
      font: '',
      measureText: (text: string) => ({ width: text.length * LETTER * 100 }),
    };
  }
}
