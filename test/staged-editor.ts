/** The node editor over stages, as its tests mount it: in a pane and with boxes of one size. */
import { portalTargetInjectionKey } from '@nuxt/ui/composables/usePortal';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, vi } from 'vitest';
import { nextTick, shallowRef } from 'vue';
import MagiciansNodeEditor from '../app/node-editor/MagiciansNodeEditor.vue';
import { STAGE_ROOM } from '../app/node-editor/stage-layout.ts';
import type { EditorNode, NodeKind } from '../app/node-editor/types.ts';
import { LetterCanvas } from './letter-canvas.ts';
import { askLessMotion } from './motion.ts';

/** A rem in pixels, as the test page draws it. */
export const REM = 16;
/** The pane, which holds the three stages only zoomed out. */
export const PANE = { width: 500, height: 500 };
/** The size that each box measures at. */
export const BOX = { width: STAGE_ROOM.box * REM, height: 60 };
/** The size that the pane measures at now. */
let pane = PANE;
/** Where the app shows the editor, and what it pops up: the body of the window that it is in. */
const place = shallowRef<HTMLElement>(document.body);

/** Reads one side of the size that an element measures at: the pane's, or a box's inside a node. */
const read = (side: 'width' | 'height') =>
  function (this: HTMLElement) {
    return this.closest('.vue-flow__node') === null ? pane[side] : BOX[side];
  };

const mounted: { unmount: () => void }[] = [];
/** Whether an element is in sight, and not in the part of a box that the zoomed out title hides. */
function isInSight(this: HTMLElement) {
  return this.closest('.invisible') === null;
}

/**
 * Has each test draw its pages at one size, with its own clock, and take them away after it. The
 * person asks for less motion, so the view goes to each place at once.
 */
export function useStagedPages() {
  beforeEach(() => {
    pane = PANE;
    place.value = document.body;
    askLessMotion(true);
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(read('width'));
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(read('height'));
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(read('height'));
    // happy-dom reads no stylesheet, so an element is out of sight by its class.
    vi.spyOn(HTMLElement.prototype, 'checkVisibility').mockImplementation(isInSight);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly resized: (entries: { target: Element }[]) => void) {}
        observe(target: Element) {
          this.resized([{ target }]);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    vi.stubGlobal('OffscreenCanvas', LetterCanvas);
  });
  afterEach(() => {
    // A press that a test leaves down ends, as a browser ends it once its grip is gone.
    document.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 1 }));
    for (const page of mounted.splice(0)) {
      page.unmount();
    }
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });
}

/** Mounts the editor over stages. */
export async function stagedEditor(
  props: { nodes: EditorNode[]; kinds: NodeKind[]; [other: string]: unknown },
  slots = {},
  mixins: object[] = [],
) {
  const { nodes, kinds, ...more } = props;
  const page = await mountSuspended(MagiciansNodeEditor, {
    props: {
      wires: [],
      rootLabel: 'Process',
      stages: true,
      'onUpdate:expanded': (open: string[]): void => void page.setProps({ expanded: open }),
      nodes,
      kinds,
      ...more,
    },
    slots,
    global: { mixins, provide: { [portalTargetInjectionKey]: place } },
    attachTo: document.body,
  });
  mounted.push(page);
  await drawn();
  return page;
}
/**
 * Lets Vue Flow say that its pane is ready, a millisecond after it mounts. Then a zoom lays the
 * stages out on one tick, Vue Flow takes the nodes on the next two, and the boxes draw on the last.
 */
export async function drawn() {
  vi.advanceTimersByTime(1);
  await nextTick();
  await nextTick();
  await nextTick();
  await nextTick();
}
/** Gives the pane another size, as a drag of a sash beside it does. */
export async function resizePane(size: typeof PANE) {
  pane = size;
  window.dispatchEvent(new Event('resize'));
  await drawn();
}
/** Moves the editor to the page of another window, as a tab goes there while it stays mounted. */
export async function showIn({ element }: Page, { body }: Document) {
  body.append(element.parentElement);
  place.value = body;
  await drawn();
}
/** A page with the editor. */
export type Page = Awaited<ReturnType<typeof stagedEditor>>;

/** The viewport that the network draws at. */
export function viewport(page: Page) {
  const style = page.find('.vue-flow__transformationpane').attributes('style') ?? '';
  const [, x, y, zoom] = /translate\((\S+)px, ?(\S+)px\) scale\((\S+)\)/.exec(style)!;
  return { x: Number(x), y: Number(y), zoom: Number(zoom) };
}

/** The grip that moves a box or a row, by its label. */
export const grip = (page: Page, label: string) =>
  page.find<HTMLButtonElement>(`[data-network] button[aria-label="Move ${label}"]`);
/** What the line at the foot of the network says. */
export const line = (page: Page) => page.find('[role=status]').text();
/** Presses keys on a grip, one after another. */
export async function keys(page: Page, label: string, ...pressed: string[]) {
  for (const key of pressed) {
    await grip(page, label).trigger('keydown', { key });
  }
  await drawn();
}
/** A pointer that presses a grip, and then moves by so much from there. */
export function pointer(page: Page, label: string, from = { x: 100, y: 100 }) {
  const { element } = grip(page, label);
  element.setPointerCapture = () => undefined;
  const send = async (type: string, x: number, y: number) => {
    element.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        pointerId: 1,
        clientX: from.x + x,
        clientY: from.y + y,
      }),
    );
    await drawn();
  };
  return {
    down: () => send('pointerdown', 0, 0),
    move: (x: number, y: number) => send('pointermove', x, y),
    up: () => send('pointerup', 0, 0),
  };
}
/** Shows the pane where it stands, for the edges. */
export const showPane = () =>
  vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(0, 0, PANE.width, PANE.height));
