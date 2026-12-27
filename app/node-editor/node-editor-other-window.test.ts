import { VueFlow } from '@vue-flow/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDS, editor as gliding, node, press } from '../../test/gliding-editor.ts';
import { asForeign, moveToWindow, otherWindow } from '../../test/other-window.ts';
import {
  BOX,
  PANE,
  REM,
  drawn,
  grip,
  keys,
  line,
  pointer,
  resizePane,
  showIn,
  showPane,
  useStagedPages,
  viewport,
} from '../../test/staged-editor.ts';
import type { Page } from '../../test/staged-editor.ts';
import { EDGE_SPEED } from './edge-pan.ts';
import { formAround } from './rows-away.ts';
import type { MovePlace, NodeSettings } from './types.ts';

/** A rem of the other window, which draws its text larger than the project window. */
const LARGE = 2 * REM;
const control = (name: string) => ({ type: 'Control', scope: `#/properties/${name}` });
const settingsOf = (data: NodeSettings['data']): NodeSettings => ({
  schema: {
    type: 'object',
    properties: {
      salt: { title: 'Salt', type: 'boolean', default: false },
      note: { title: 'Note', type: 'string', default: '' },
    },
  },
  uischema: {
    type: 'VerticalLayout',
    elements: [{ type: 'Group', label: 'Dough', elements: [control('salt'), control('note')] }],
  },
  data,
});
const AT = { x: 0, y: 0 };
const boxes = (stage: string) => [1, 2, 3].map((at) => `${stage}-${at}`);
const nodesOf = (data: NodeSettings['data'] = {}, gone: string[] = []) =>
  IDS.map((id) =>
    node(id, {
      kind: 'stage',
      nodes: boxes(id)
        .filter((each) => !gone.includes(each))
        .map((each) => node(each, { moves: true, removable: true, settings: settingsOf(data) })),
    }),
  );
/** The places of a box of the first stage: each one in it, and then the start of the last. */
function placesOf(id: string): MovePlace[] {
  const rest = boxes('first').filter((each) => each !== id);
  return [
    ...boxes('first').map((each, at) => ({
      id: `place ${at}`,
      says: `step ${at + 1} of 3`,
      now: each === id,
      frames: [
        { frame: 'first', nodes: rest.toSpliced(at, 0, id).map((its) => ({ id: its })), wires: [] },
      ],
    })),
    {
      id: 'far',
      says: 'the start of the last stage',
      now: false,
      frames: [
        { frame: 'first', nodes: rest.map((its) => ({ id: its })), wires: [] },
        {
          frame: 'fourth',
          nodes: [id, ...boxes('fourth')].map((its) => ({ id: its })),
          wires: [],
        },
      ],
    },
  ];
}

/** The height that the rows of a heading draw at, in pixels. */
let rowsHeight = 48;
useStagedPages();
beforeEach(() => {
  rowsHeight = 48;
  const real = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element) =>
    element.matches('[data-rows]')
      ? Object.assign(Object.create(null), { height: `${rowsHeight}px` })
      : real(element),
  );
});

/** The editor in a window of its own, where the view goes to each place at once unless it `glides`. */
async function inWindow(props: Record<string, unknown> = {}, { glides = false } = {}) {
  const page = await gliding({ nodes: nodesOf(), opensOn: 'first', placesOf, ...props });
  return { page, other: await moveToWindow(page, { rem: LARGE, less: !glides }) };
}
const box = (page: Page, id: string) =>
  page.find<HTMLElement>(`[data-network] [data-node="${id}"]`);
const choose = (page: Page, id: string) =>
  page.find<HTMLElement>(`[data-network] [data-node="${id}"] [data-choose]`);
const rows = (page: Page, id: string) =>
  box(page, id).element.querySelector<HTMLElement>('[data-rows]')!;
const heading = (page: Page, id: string, label = 'Dough') =>
  box(page, id)
    .findAll<HTMLElement>('[data-heading]')
    .find((each) => each.text().startsWith(label))!;
/** Presses Escape on a page, outside everything in it. */
const escape = ({ body }: Document) =>
  body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
/** Lets the rows measure themselves, and then leave the page. */
async function settled() {
  await drawn();
  await drawn();
}
async function open(page: Page, id: string) {
  await heading(page, id).trigger('click');
  await settled();
}
/** The text field in the open heading of a box, with the focus in it. */
function writeIn(page: Page, id: string) {
  const field = rows(page, id).querySelector<HTMLInputElement>('input:not([type=checkbox])')!;
  field.focus();
  return field;
}
const drawnNode = (page: Page, id: string) =>
  page
    .findComponent(VueFlow)
    .props('nodes')!
    .find((each) => each.id === id)!;

describe('the focus in a window of its own', () => {
  it('pans the network to what a key gives it, and stops the glide', async () => {
    const { page, other } = await inWindow({}, { glides: true });
    await press(page, 'Label fourth');
    await other.frame();
    const before = viewport(page);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this === other.page.activeElement
        ? new DOMRect(PANE.width + 300, 100, 100, 50)
        : new DOMRect(0, 0, PANE.width, PANE.height);
    });
    const next = choose(page, 'first-2');
    await next.trigger('keydown', { key: 'Tab' });
    next.element.focus();
    await drawn();
    expect(viewport(page).x).toBeCloseTo(before.x - 400 - LARGE);
    expect(other.frames.size).toBe(0);
  });

  it('keeps the view still while it is in a form, as the pane changes size', async () => {
    const { page } = await inWindow();
    await open(page, 'first-1');
    writeIn(page, 'first-1');
    const before = viewport(page);
    await resizePane({ width: 900, height: 400 });
    expect(viewport(page)).toEqual(before);
  });

  it('keeps the rows that it is in on the page, also while the window is away', async () => {
    const { page, other } = await inWindow();
    await open(page, 'first-1');
    const field = writeIn(page, 'first-1');
    await press(page, 'Label fourth');
    await settled();
    expect(field.isConnected).toBe(true);
    const isThere = vi.spyOn(other.page, 'hasFocus').mockReturnValue(false);
    field.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    await settled();
    expect(field.isConnected).toBe(true);
    isThere.mockReturnValue(true);
    field.blur();
    await settled();
    expect(field.isConnected).toBe(false);
  });

  it('counts the open list of a select as in the form', async () => {
    const { page, other } = await inWindow();
    await open(page, 'first-1');
    rows(page, 'first-1').setAttribute('aria-controls', 'choices');
    other.page.body.insertAdjacentHTML(
      'beforeend',
      '<div role="listbox" id="choices"><i role="option">Rye</i></div>',
    );
    const option = other.page.querySelector('[role=option]')!;
    expect(formAround(option)).toBe(box(page, 'first-1').find('[data-node-settings]').element);
  });

  it('stays on its box as the boxes swap to their titles', async () => {
    const { page, other } = await inWindow();
    const inForm = heading(page, 'first-1').element;
    inForm.focus();
    vi.spyOn(HTMLElement.prototype, 'checkVisibility').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this !== inForm;
    });
    await press(page, 'Everything');
    await drawn();
    expect(other.page.activeElement).toBe(choose(page, 'first-1').element);
  });

  it('goes on to the next box once the person removes one', async () => {
    const { page, other } = await inWindow();
    const remove = box(page, 'first-2').find<HTMLElement>(
      'button[aria-label="Remove Label first-2"]',
    );
    remove.element.focus();
    await remove.trigger('click');
    remove.element.blur();
    await page.setProps({ nodes: nodesOf({}, ['first-2']) });
    await drawn();
    expect(other.page.activeElement).toBe(choose(page, 'first-3').element);
    // What has the focus outside the editor keeps it.
    await box(page, 'first-3').find('button[aria-label="Remove Label first-3"]').trigger('click');
    const outside = other.page.body.appendChild(document.createElement('button'));
    outside.focus();
    await page.setProps({ nodes: nodesOf({}, ['first-2', 'first-3']) });
    await drawn();
    expect(other.page.activeElement).toBe(outside);
  });

  it('stays on its box as the list takes the place of the network', async () => {
    let listWidth = 0;
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => listWidth);
    const { page, other } = await inWindow({ listBelow: 30 });
    choose(page, 'first-2').element.focus();
    listWidth = 300;
    await other.sizes();
    const { activeElement } = other.page;
    expect(activeElement?.closest('[data-editor-form$="-list"]')).not.toBeNull();
    expect(activeElement?.closest('[data-node]')?.getAttribute('data-node')).toBe('first-2');
    // A node that the person leaves for the page has the focus no more.
    choose(page, 'first-2').element.focus();
    choose(page, 'first-2').element.blur();
    listWidth = 0;
    await other.sizes();
    expect(other.page.activeElement).toBe(other.page.body);
  });

  it('goes to the first node of a group that opens from the list', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
    const { page, other } = await inWindow({
      stages: false,
      listBelow: 30,
      nodes: [
        node('group', { kind: 'stage', position: AT, nodes: [node('inner', { position: AT })] }),
      ],
      'onUpdate:path': (path: string[]) => page.setProps({ path }),
    });
    await page.setProps({ path: ['group'] });
    await drawn();
    expect(other.page.activeElement?.closest('[data-node]')?.getAttribute('data-node')).toBe(
      'inner',
    );
    // What has the focus outside the editor keeps it.
    const outside = other.page.body.appendChild(document.createElement('button'));
    outside.focus();
    await page.setProps({ path: [] });
    await page.setProps({ path: ['group'] });
    await drawn();
    expect(other.page.activeElement).toBe(outside);
  });

  it('comes back to the grip of a moved box, by the frames of that window', async () => {
    const { page, other } = await inWindow();
    const { element } = grip(page, 'Label first-1');
    element.focus();
    await page.setProps({ nodes: nodesOf({ salt: true }) });
    element.blur();
    const focus = vi.spyOn(element, 'focus').mockImplementationOnce(() => undefined);
    await other.frame();
    expect(focus).toHaveBeenCalledOnce();
    await other.frame();
    expect(other.page.activeElement).toBe(element);
  });
});

describe('a press and a key in a window of its own', () => {
  it('puts the light out on Escape on the page, in whichever window shows the editor', async () => {
    const { page, other } = await inWindow({ selected: 'first-1' });
    const heard = () => page.emitted('update:selected') ?? [];
    escape(other.page);
    expect(heard()).toEqual([[undefined]]);
    const third = otherWindow();
    await showIn(page, third.page);
    await page.setProps({ selected: 'first-2' });
    escape(other.page);
    expect(heard()).toHaveLength(1);
    escape(third.page);
    expect(heard()).toHaveLength(2);
  });

  it('keeps the rows still until the press ends, so its click meets its control', async () => {
    const { page, other } = await inWindow();
    await open(page, 'first-1');
    await page.setProps({ nodes: nodesOf({ salt: true }) });
    const labels = () =>
      box(page, 'first-1')
        .findAll('[data-heading]')
        .map((each) => each.text());
    await settled();
    expect(labels()[0]).toContain('Not the default');
    box(page, 'first-2').element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await page.setProps({ nodes: nodesOf() });
    await settled();
    expect(labels()).toHaveLength(2);
    other.page.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    await settled();
    expect(labels()).toHaveLength(1);
  });

  it('puts a lifted box down where the person presses, in the reach of that window', async () => {
    const { page } = await inWindow();
    await keys(page, 'Label first-1', ' ');
    const there = box(page, 'first-3').element;
    const at = { bubbles: true, cancelable: true, detail: 1, clientX: 250, clientY: 250 };
    const down = new MouseEvent('mousedown', at);
    there.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    // Six pixels is a pan in the project window, and a click where a rem is twice as large.
    there.dispatchEvent(new MouseEvent('click', { ...at, clientX: 256 }));
    await drawn();
    expect(page.emitted('place')).toHaveLength(1);
    expect(grip(page, 'Label first-1').attributes('aria-pressed')).toBe('false');
  });

  it('moves the view along with a carried box, by the frames and the rem of that window', async () => {
    showPane();
    const { page, other } = await inWindow();
    const { down, move, up } = pointer(page, 'Label first-1', { x: 250, y: 250 });
    await down();
    await move(0, 10);
    await move(250, 0);
    const before = viewport(page);
    await other.frame();
    await other.frame();
    // The first frame only starts the clock of the move.
    expect(viewport(page).x).toBeCloseTo(before.x - (EDGE_SPEED * LARGE * 16) / 1000);
    await up();
    expect(other.frames.size).toBe(0);
  });

  it('takes what the browser made there as an element', async () => {
    const { page, other } = await inWindow({}, { glides: true });
    await press(page, 'Label fourth');
    await other.frame();
    expect(other.frames.size).toBe(1);
    const canvas = page.find('.vue-flow__pane').element;
    await asForeign(() => canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    expect(other.frames.size).toBe(0);
  });
});

describe('the sizes in a window of its own', () => {
  it('go by the rem of that window, and by what its own observers see', async () => {
    const { page, other } = await inWindow();
    const { width } = drawnNode(page, 'first-1').data.staged.size;
    expect(width).toBeCloseTo((BOX.width / REM) * LARGE);
    const watched = other.watched();
    expect(watched.some((each) => box(page, 'first-1').element.contains(each))).toBe(true);
    const { y } = drawnNode(page, 'first-2').position;
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(BOX.height + 100);
    await other.sizes();
    expect(drawnNode(page, 'first-2').position.y).toBe(y + 100);
  });

  it('keep the room of the rows that left the page, also as a font loads there', async () => {
    const { page, other } = await inWindow();
    await open(page, 'first-1');
    await press(page, 'Label fourth');
    await settled();
    expect(rows(page, 'first-1').style.height).toBe('1.5rem');
    rowsHeight = 64;
    other.page.fonts.dispatchEvent(new Event('loadingdone'));
    await settled();
    expect(rows(page, 'first-1').style.height).toBe('2rem');
  });

  it('give the focus to the last row on the way back from what the browser made there', async () => {
    const { page, other } = await inWindow();
    await open(page, 'first-1');
    await press(page, 'Label fourth');
    await settled();
    const after = other.page.body.appendChild(document.createElement('button'));
    const room = rows(page, 'first-1');
    await asForeign(() =>
      room.dispatchEvent(new FocusEvent('focusin', { bubbles: true, relatedTarget: after })),
    );
    const fields = rows(page, 'first-1').querySelectorAll('input');
    expect(other.page.activeElement).toBe([...fields].at(-1));
  });

  it('wait for a hidden room to show by the observers of that window', async () => {
    const { page, other } = await inWindow();
    await press(page, 'Label fourth');
    await settled();
    rowsHeight = Number.NaN;
    await open(page, 'first-1');
    expect(other.watched()).toContain(rows(page, 'first-1'));
    rowsHeight = 64;
    await other.sizes();
    await settled();
    expect(rows(page, 'first-1').style.height).toBe('2rem');
    expect(other.watched()).not.toContain(rows(page, 'first-1'));
  });

  it('keep a box that the keys move clear of the edge, by the rem of that window', async () => {
    const { page } = await inWindow();
    await keys(page, 'Label first-1', ' ', 'ArrowDown', 'ArrowDown', 'ArrowDown');
    expect(line(page)).toContain('the start of the last stage');
    const { x, zoom } = viewport(page);
    const stage = drawnNode(page, 'fourth').position.x;
    const at = drawnNode(page, 'first-1');
    const start = x + (stage + at.position.x) * zoom;
    const end = start + at.data.staged.size.width * zoom;
    // A box wider than the view shows from its start.
    expect(end > PANE.width ? start : PANE.width - end).toBeCloseTo(LARGE);
  });
});
