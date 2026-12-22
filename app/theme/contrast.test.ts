/** The error colour's contrast in light mode, on the surfaces that the theme draws it on. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import colors from 'tailwindcss/colors';
import { compileStyle } from 'vue/compiler-sfc';
import { describe, expect, it } from 'vitest';
import { DISABLED_LOOK } from './disabled-look.ts';
import { useAppConfig } from '#imports';

type Rgb = readonly [red: number, green: number, blue: number];

/** The tokens that a stylesheet sets for light mode, when the person asks for no more contrast. */
function lightTokens(file: string) {
  const tokens = new Map<string, string>();
  compileStyle({
    filename: file,
    id: 'theme',
    source: readFileSync(file, 'utf8'),
    postcssPlugins: [
      {
        postcssPlugin: 'light tokens',
        Rule(rule: {
          selectors: string[];
          parent?: { name?: string };
          each: (seen: (part: { prop?: string; value?: string }) => void) => void;
        }) {
          if (!rule.selectors.includes('.light') || rule.parent?.name === 'media') {
            return;
          }
          rule.each(({ prop, value }) => {
            if (prop?.startsWith('--') && value !== undefined) {
              tokens.set(prop, value);
            }
          });
        },
      },
    ],
  });
  return tokens;
}

const layer = lightTokens(join(import.meta.dirname, 'main.css'));
const nuxtUi = lightTokens(createRequire(import.meta.url).resolve('@nuxt/ui/runtime/index.css'));

/** Red, green and blue of an `oklch()` colour, each as linear light from 0 to 1. */
function linear(oklch: string): Rgb {
  const [lightness, chroma, hue] = oklch.match(/[\d.]+/gu)!.map(Number);
  const angle = (hue! * Math.PI) / 180;
  const [a, b] = [chroma! * Math.cos(angle), chroma! * Math.sin(angle)];
  const light = lightness! / 100;
  const long = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
}

/** Linear light as sRGB. A colour outside what sRGB can show goes to its edge, as on a screen. */
function encoded(light: number) {
  const part = Math.min(1, Math.max(0, light));
  return part <= 0.0031308 ? 12.92 * part : 1.055 * part ** (1 / 2.4) - 0.055;
}
const decoded = (part: number) =>
  part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;

/** The colour a token gives in light mode, such as `var(--ui-color-error-800)`, as sRGB. */
function colourOf(token: string): Rgb {
  const value = layer.get(token) ?? nuxtUi.get(token)!;
  if (value === '#fff') {
    return [1, 1, 1];
  }
  const [, name, step] = /^var\(--ui-color-(\w+)-(\d+)\)$/u.exec(value)!;
  const palette = Reflect.get(colors, Reflect.get(useAppConfig().ui.colors, name!));
  const [red, green, blue] = linear(Reflect.get(palette, step!));
  return [encoded(red), encoded(green), encoded(blue)];
}

/** A colour drawn over another at a part of its strength. */
const over = (top: Rgb, under: Rgb, strength: number): Rgb => [
  top[0] * strength + under[0] * (1 - strength),
  top[1] * strength + under[1] * (1 - strength),
  top[2] * strength + under[2] * (1 - strength),
];

const luminance = ([red, green, blue]: Rgb) =>
  0.2126 * decoded(red) + 0.7152 * decoded(green) + 0.0722 * decoded(blue);

/** The contrast of two colours, as WCAG measures it. */
function contrast(one: Rgb, other: Rgb) {
  const [dark, light] = [luminance(one), luminance(other)].toSorted((a, b) => a - b);
  return (light! + 0.05) / (dark! + 0.05);
}

/** What WCAG AA asks of text. */
const AA = 4.5;
/** How strong the theme draws dimmed text: a disabled control's, and a link's under the pointer. */
const DIMMED = Number(/opacity-(\d+)/u.exec(DISABLED_LOOK)![1]) / 100;
/** How strong the tint is that an error button takes under the pointer. */
const TINT = 0.1;

describe('error text in light mode', () => {
  it.each([
    ['the page', '--ui-bg'],
    ['a raised surface', '--ui-bg-elevated'],
    ['a raised surface under the pointer', '--ui-bg-accented'],
  ])('meets AA on %s, dimmed too', (_where, surface) => {
    const [error, under] = [colourOf('--ui-error'), colourOf(surface)];
    expect(contrast(error, under)).toBeGreaterThanOrEqual(AA);
    expect(contrast(over(error, under, DIMMED), under)).toBeGreaterThanOrEqual(AA);
  });

  it('meets AA on the tint of an error button under the pointer, on a raised surface', () => {
    const error = colourOf('--ui-error');
    const tinted = over(error, colourOf('--ui-bg-elevated'), TINT);
    expect(contrast(error, tinted)).toBeGreaterThanOrEqual(AA);
  });
});
