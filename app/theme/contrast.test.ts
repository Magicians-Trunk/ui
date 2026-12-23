/** The contrast of the theme's error text and disabled icons, on the surfaces it draws them on. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import colors from 'tailwindcss/colors';
import { compileStyle } from 'vue/compiler-sfc';
import { describe, expect, it } from 'vitest';
import { DISABLED_LOOK, ICON_DISABLED_LOOK } from './disabled-look.ts';
import { useAppConfig } from '#imports';

type Rgb = readonly [red: number, green: number, blue: number];

/** The theme that a rule is for, and whether the person asks for more contrast. */
interface Asked {
  theme: 'light' | 'dark';
  more: boolean;
}

/** What a stylesheet sets in the rules that name a selector, for the contrast that is asked for. */
function declared(file: string, selector: string, more: boolean) {
  const found = new Map<string, string>();
  compileStyle({
    filename: file,
    id: 'theme',
    source: readFileSync(file, 'utf8'),
    postcssPlugins: [
      {
        postcssPlugin: 'declared',
        Rule(rule: {
          selectors: string[];
          parent?: { name?: string };
          each: (seen: (part: { prop?: string; value?: string }) => void) => void;
        }) {
          if (!rule.selectors.includes(selector) || (rule.parent?.name === 'media') !== more) {
            return;
          }
          rule.each(({ prop, value }) => {
            if (prop !== undefined && value !== undefined) {
              found.set(prop, value);
            }
          });
        },
      },
    ],
  });
  return found;
}

const LAYER = join(import.meta.dirname, 'main.css');
const NUXT_UI = createRequire(import.meta.url).resolve('@nuxt/ui/runtime/index.css');

/** The tokens that the page has: Nuxt UI's, under the layer's own, under those of more contrast. */
const tokensOf = ({ theme, more }: Asked) =>
  new Map([
    ...declared(NUXT_UI, `.${theme}`, false),
    ...declared(LAYER, `.${theme}`, false),
    ...(more ? declared(LAYER, `.${theme}`, true) : []),
  ]);
const LIGHT: Asked = { theme: 'light', more: false };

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

/** The colour a token gives, such as `var(--ui-color-error-800)`, as sRGB. */
function colourOf(token: string, asked: Asked = LIGHT): Rgb {
  const value = tokensOf(asked).get(token)!;
  if (value === '#fff') {
    return [1, 1, 1];
  }
  const named = /^var\(--ui-color-(\w+)-(\d+)\)$/u.exec(value);
  const palette = named && Reflect.get(colors, Reflect.get(useAppConfig().ui.colors, named[1]!));
  const [red, green, blue] = linear(palette ? Reflect.get(palette, named[2]!) : value);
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

/** What WCAG AA asks of a control's icon. */
const AA_ICON = 3;

const contrastOn = (surface: string, asked: Asked) =>
  contrast(colourOf('--ui-icon-disabled', asked), colourOf(surface, asked));

describe('the icon of an icon button that the person cannot use', () => {
  it.each(['light', 'dark'] as const)(
    'is stronger where the person asks for more contrast, in %s mode',
    (theme) => {
      for (const surface of ['--ui-bg', '--ui-bg-elevated']) {
        const more = contrastOn(surface, { theme, more: true });
        expect(more).toBeGreaterThan(contrastOn(surface, { theme, more: false }));
        expect(more).toBeGreaterThanOrEqual(AA_ICON);
      }
    },
  );

  it('keeps its full strength there, where another disabled control is a little dimmed', () => {
    const { opacity } = Object.fromEntries(declared(LAYER, "[aria-disabled='true']", true));
    const [, name, dimmed] = /^var\((--[\w-]+), ([\d.]+)\)$/u.exec(opacity!)!;
    expect(Number(dimmed)).toBeLessThan(1);
    expect(ICON_DISABLED_LOOK.split(' ')).toContain(`aria-disabled:[${name}:1]`);
  });
});

describe('the marks on the cards of a catalog', () => {
  it.each(['light', 'dark'] as const)(
    'meet AA on their tint and with none, in %s mode',
    (theme) => {
      const asked: Asked = { theme, more: false };
      const [text, info] = [colourOf('--ui-text', asked), colourOf('--ui-info', asked)];
      const page = colourOf('--ui-bg', asked);
      expect(contrast(text, page)).toBeGreaterThanOrEqual(AA);
      expect(contrast(text, over(info, page, TINT))).toBeGreaterThanOrEqual(AA);
    },
  );
});
