/** The largest size at which a title fits its room, as the page's own font draws it. */
import type { Dimensions } from '@vue-flow/core';

/** The height of a line of a title, as a share of its font size. */
export const TITLE_LINE = 1.15;

/** The font size that the words are measured at, which gives their widths enough digits. */
const MEASURED_AT = 100;

/** The width of each text at a font size of 1, in the page's own font, as bold as a title. */
function widthsOf(texts: string[]): number[] {
  const canvas = new OffscreenCanvas(1, 1).getContext('2d')!;
  canvas.font = `600 ${MEASURED_AT}px ${getComputedStyle(document.body).fontFamily}`;
  return texts.map((text) => canvas.measureText(text).width / MEASURED_AT);
}

/** How many lines the words take at a font size, in a room of this width. */
function linesOf(words: number[], space: number, size: number, width: number): number {
  let lines = 1;
  let x = 0;
  for (const word of words) {
    if (x > 0 && x + (space + word) * size > width) {
      lines += 1;
      x = 0;
    }
    x += (x > 0 ? space + word : word) * size;
  }
  return lines;
}

/** The largest whole font size at which every word of a title stays whole and no line is lost. */
export function titleSize(title: string, { width, height }: Dimensions): number {
  const [space, ...words] = widthsOf([' ', ...title.split(/\s+/)]);
  const longest = Math.max(...words);
  let size = Math.floor(Math.min(height / TITLE_LINE, width / longest));
  while (size > 1 && linesOf(words, space!, size, width) * size * TITLE_LINE > height) {
    size -= 1;
  }
  return Math.max(1, size);
}

/** The largest font size at which a heading fits its room on one line, with `beside` ems beside it. */
export function headingSize(heading: string, width: number, beside: number): number {
  return width / (widthsOf([heading])[0]! + beside);
}
