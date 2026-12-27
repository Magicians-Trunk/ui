import type { ComponentPublicInstance } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IDS,
  editor,
  frame,
  node,
  press,
  pressCanvas,
  settle,
  through,
} from '../../test/gliding-editor.ts';
import { askLessMotion } from '../../test/motion.ts';
import { drawn, useStagedPages, viewport } from '../../test/staged-editor.ts';
import type { Page } from '../../test/staged-editor.ts';
import NodeEditorForm from './NodeEditorForm.vue';
import { FAR_ZOOM } from './stage-layout.ts';
import type { NodeSettings } from './types.ts';

const SETTINGS: NodeSettings = {
  schema: {
    type: 'object',
    properties: { salt: { title: 'Salt', type: 'boolean', default: true } },
  },
  uischema: {
    type: 'VerticalLayout',
    elements: [{ type: 'Control', scope: '#/properties/salt' }],
  },
  data: {},
};
/** Six stages, of which a glide from end to end passes four. The boxes beside its ends are near it. */
const ROW = [...IDS, 'fifth', 'sixth'];
const STAGES = ROW.map((id) =>
  node(id, { kind: 'stage', nodes: [node(`${id}-box`, { settings: SETTINGS })] }),
);

/** The boxes whose form mounted, in order. */
let mounted: string[] = [];
const counting = {
  mounted(this: ComponentPublicInstance) {
    if (this.$.type === NodeEditorForm) {
      const at = this.$el instanceof Element ? this.$el : this.$el.parentElement;
      mounted.push(at.closest('[data-node]').getAttribute('data-node'));
    }
  },
};

useStagedPages();
beforeEach(() => {
  askLessMotion(false);
  const real = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element) =>
    element.matches('[data-rows]')
      ? Object.assign(Object.create(null), { height: '48px' })
      : real(element),
  );
});

/** The editor at a place, with the count of the forms that mount from then on. */
async function editorAt(name: string) {
  const page = await editor({ nodes: STAGES, expanded: ROW }, [counting]);
  await press(page, name);
  await settle(page);
  mounted = [];
  return page;
}
/** The boxes that show their form. */
const formsIn = (page: Page) =>
  page
    .findAll('[data-node]:has([data-row])')
    .map((each) => each.attributes('data-node')!)
    .toSorted();
const heightOf = (page: Page, box: string) =>
  page.find<HTMLElement>(`[data-node="${box}"] [data-rows]`).element.style.height;

describe('the forms of the boxes that a glide passes', () => {
  it('stay off the page from the first stage to the last, where only the forms near it mount', async () => {
    const page = await editorAt('Label first');
    expect(formsIn(page)).toEqual(['first-box', 'second-box']);
    await press(page, 'Label sixth');
    const heights = await through(page, (now) => heightOf(now, 'third-box'));
    expect(new Set(heights)).toEqual(new Set(['3rem']));
    expect(formsIn(page)).toEqual(['fifth-box', 'sixth-box']);
    expect(mounted.toSorted()).toEqual(['fifth-box', 'sixth-box']);
  });

  it('keep the form where the glide starts until it ends', async () => {
    const page = await editorAt('Label first');
    await press(page, 'Label sixth');
    await frame();
    expect(formsIn(page)).toEqual(['fifth-box', 'first-box', 'second-box', 'sixth-box']);
  });

  it('draw at once where the glide stops', async () => {
    const page = await editorAt('Label first');
    await press(page, 'Label sixth');
    await frame();
    await frame();
    await frame();
    expect(formsIn(page)).not.toContain('third-box');
    await pressCanvas(page);
    await drawn();
    expect(formsIn(page)).toContain('third-box');
  });

  it('mount none on the way to Everything, and those near the stage on the way back', async () => {
    const page = await editorAt('Label sixth');
    await press(page, 'Everything');
    await settle(page);
    expect(viewport(page).zoom).toBeLessThan(FAR_ZOOM);
    expect(mounted).toEqual([]);
    await press(page, 'Label sixth');
    await settle(page);
    expect(mounted.toSorted()).toEqual(['fifth-box', 'sixth-box']);
  });
});
