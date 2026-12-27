/** The node editor over four stages, as the tests of its glide mount it and run its frames. */
import { vi } from 'vitest';
import { GLIDE } from '../app/node-editor/glide.ts';
import type { EditorNode, NodeKind } from '../app/node-editor/types.ts';
import { askLessMotion } from './motion.ts';
import { drawn, stagedEditor, viewport } from './staged-editor.ts';
import type { Page } from './staged-editor.ts';

const KINDS: NodeKind[] = [
  { id: 'step', label: 'Step', form: 'step', inputs: [], outputs: [], flags: false },
  { id: 'stage', label: 'Stage', form: 'group', inputs: [], outputs: [], flags: false },
];
export const node = (id: string, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'step',
  label: `Label ${id}`,
  bypassed: false,
  displayed: false,
  ...more,
});
export const IDS = ['first', 'second', 'third', 'fourth'];
export const STAGES = IDS.map((id) =>
  node(id, {
    kind: 'stage',
    nodes: [1, 2, 3].map((at) => node(`${id}-${at}`, { moves: true })),
  }),
);
/** How long a frame of the test's clock takes. */
export const FRAME = 16;
/** The editor over the four stages, with every stage open. */
export const editor = (props: Record<string, unknown> = {}, mixins: object[] = []) =>
  stagedEditor(
    {
      nodes: STAGES,
      kinds: KINDS,
      expanded: IDS,
      placesOf: (id: string) => [
        {
          id: 'here',
          says: 'step 1 of 1',
          now: true,
          frames: [{ frame: 'first', nodes: [{ id }], wires: [] }],
        },
      ],
      ...props,
    },
    {},
    mixins,
  );
const menuButton = (page: Page, name: string) =>
  page.findAll('nav button').find((each) => each.text().endsWith(name))!;
/** Presses a step of the step menu. */
export const press = (page: Page, name: string) => menuButton(page, name).trigger('click');
/** The place that the parent last heard, as it keeps it. */
export const lastPlace = (page: Page) => page.emitted('update:stagesPlace')!.at(-1);
/** Runs the clock on by a frame, and draws it. */
export async function frame() {
  vi.advanceTimersByTime(FRAME);
  await drawn();
}
/** Runs a whole glide, and gives what `read` reads at each frame of it. */
export async function through<Read>(page: Page, read: (page: Page) => Read): Promise<Read[]> {
  const seen: Read[] = [];
  for (let ran = 0; ran < GLIDE + 3 * FRAME; ran += FRAME) {
    await frame();
    seen.push(read(page));
  }
  return seen;
}
/** Waits until the view stands still. */
export const settle = (page: Page) => through(page, viewport);
/** Where the view goes for a person who asks for less motion. */
export async function goalOf(ask: (page: Page) => Promise<unknown>, props = {}) {
  askLessMotion(true);
  const page = await editor(props);
  await ask(page);
  await drawn();
  const goal = viewport(page);
  askLessMotion(false);
  return goal;
}

/** Presses the empty canvas. */
export async function pressCanvas(page: Page) {
  page
    .find('.vue-flow__pane')
    .element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  await drawn();
}
