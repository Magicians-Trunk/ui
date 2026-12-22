// @vitest-environment node
/** The windowing's width, which the script and the stylesheet keep under the same name, agrees. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compileStyle } from 'vue/compiler-sfc';
import { describe, expect, it } from 'vite-plus/test';
import { BASE_REM, metrics, PANES_BESIDE, pixels, WIDE } from './sizes.ts';

const css = readFileSync(join(import.meta.dirname, 'windowing-sizes.css'), 'utf8');
const SET = new Map<string, string>();
compileStyle({
  filename: 'windowing-sizes.css',
  id: 'sizes',
  source: css,
  postcssPlugins: [
    {
      postcssPlugin: 'sizes',
      Declaration({ prop, value }: { prop: string; value: string }) {
        if (prop.startsWith('--')) {
          SET.set(prop, value);
        }
      },
    },
  ],
});

describe('the windowing sizes', () => {
  it('put the groups beside each other at the one window width, in rem, script and stylesheet', () => {
    expect(SET.get('--breakpoint-panes-beside')).toBe(`${PANES_BESIDE}rem`);
    expect(WIDE).toBe(`(min-width: ${PANES_BESIDE}rem)`);
  });

  it('draw every tab bar and strip at the one row height, script and stylesheet', () => {
    expect(SET.get('--windowing-row')).toBe(`${metrics.row}rem`);
  });

  it("turn into pixels at the page's rem, all but the share of a side that splits a group", () => {
    const { sideZone, ...lengths } = metrics;
    for (const rem of [BASE_REM, 20]) {
      const { sideZone: share, ...drawn } = pixels(rem);
      expect(share).toBe(sideZone);
      expect(drawn).toEqual(
        Object.fromEntries(Object.entries(lengths).map(([name, size]) => [name, size * rem])),
      );
    }
    expect(pixels()).toEqual(pixels(BASE_REM));
  });
});
