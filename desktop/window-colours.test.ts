import { describe, expect, it } from 'vite-plus/test';
import { frameColours, pageBackground } from './window-colours.ts';

/** WCAG's relative luminance of a `#rrggbb` colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.039_28 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** WCAG's contrast ratio between two `#rrggbb` colours. */
function contrast(one: string, other: string): number {
  const [light, dark] = [luminance(one), luminance(other)].toSorted((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
}

describe('the window colours', () => {
  it.each([true, false])('sets the frame apart from the page, dark %s', (dark) => {
    expect(frameColours(dark).color).not.toBe(pageBackground(dark));
  });

  it.each([true, false])('keeps the window buttons readable on the frame, dark %s', (dark) => {
    const { color, symbolColor } = frameColours(dark);
    expect(contrast(color, symbolColor)).toBeGreaterThanOrEqual(4.5);
  });
});
