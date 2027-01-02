/** The keyboard over stages: the arrow keys from box to box, and the few stops that Tab makes. */
import { describe, expect, it } from 'vitest';
import { stagedEditor, useStagedPages } from '../../test/staged-editor.ts';
import type { Page } from '../../test/staged-editor.ts';
import type { EditorNode, NodeKind } from './types.ts';

const port = (id: string, label: string) => ({ id, label });
const KINDS: NodeKind[] = [
  {
    id: 'step',
    label: 'Step',
    form: 'step',
    inputs: [port('in', 'Input')],
    outputs: [port('out', 'Output')],
    flags: 'display',
  },
  { id: 'stage', label: 'Stage', form: 'group', inputs: [], outputs: [], flags: false },
];
const step = (id: string, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'step',
  label: id,
  bypassed: false,
  displayed: false,
  ...more,
});
/** Two columns, `a` and `b` over `c`, then a stage of `d` over `part`, which holds `e`. */
const NODES: EditorNode[] = [
  step('first', {
    kind: 'stage',
    nodes: [step('a', { column: 0 }), step('b', { column: 1 }), step('c', { column: 1 })],
  }),
  step('second', {
    kind: 'stage',
    nodes: [step('d'), step('part', { kind: 'stage', nodes: [step('e')] })],
  }),
];

useStagedPages();
const editor = (props: Record<string, unknown> = {}, slots = {}) =>
  stagedEditor(
    {
      nodes: NODES,
      kinds: KINDS,
      expanded: ['first', 'second', 'part'],
      unwireRefusal: 'The boxes stay wired.',
      // At a size to read, where a box shows its controls too.
      opensOn: 'first',
      ...props,
    },
    slots,
  );

const choose = (page: Page, id: string) =>
  page.find<HTMLElement>(`[data-node="${id}"] [data-choose]`);
const title = (page: Page, id: string) =>
  page.find<HTMLElement>(`[data-frame="${id}"] [data-frame-title]`);

/** What has the focus: the name of a control, or the box or the frame whose title it is. */
function focused() {
  const active = document.activeElement!;
  const named = active.getAttribute('aria-label');
  if (named !== null) {
    return named;
  }
  const box = active.closest('[data-node]')?.getAttribute('data-node');
  return box ?? `title of ${active.closest('[data-frame]')?.getAttribute('data-frame')}`;
}

/** Presses a key on what has the focus. Whether the editor took it. */
function press(key: string, held: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...held });
  document.activeElement!.dispatchEvent(event);
  return event.defaultPrevented;
}

/** Where each of these keys goes, one after another. */
const walk = (...keys: string[]) =>
  keys.map((key) => {
    press(key);
    return focused();
  });

describe('The arrow keys over stages', () => {
  it('go from box to box, and to the titles of the frames', async () => {
    const page = await editor();
    title(page, 'first').element.focus();
    expect(walk('ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'ArrowUp')).toEqual([
      'a',
      'b',
      'c',
      'b',
      'title of first',
    ]);
    expect(walk('ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown')).toEqual([
      'title of second',
      'd',
      'title of part',
      'e',
    ]);
  });

  it('go to the nearest box of the stage beside, and back', async () => {
    const page = await editor();
    choose(page, 'b').element.focus();
    expect(walk('ArrowRight', 'ArrowLeft', 'ArrowLeft')).toEqual(['d', 'b', 'a']);
  });

  it('stay where nothing is that way, or with a key held, or on another control', async () => {
    const page = await editor();
    choose(page, 'e').element.focus();
    expect(press('ArrowDown')).toBe(false);
    expect(press('ArrowUp', { shiftKey: true })).toBe(false);
    expect(focused()).toBe('e');
    page.find<HTMLElement>('[aria-label="Display e"]').element.focus();
    expect(press('ArrowUp')).toBe(false);
    expect(focused()).toBe('Display e');
  });

  it('pass over a box that the app draws with no title of the editor', async () => {
    const page = await editor({}, { node: () => 'Its own' });
    title(page, 'first').element.focus();
    expect(press('ArrowDown')).toBe(false);
    expect(focused()).toBe('title of first');
  });

  it('go nowhere from a box that the page still draws and the network has no more', async () => {
    const page = await editor();
    page.find<HTMLElement>('[data-node="a"]').element.dataset.node = 'gone';
    choose(page, 'gone').element.focus();
    expect(press('ArrowDown')).toBe(false);
    expect(focused()).toBe('gone');
  });

  it('do nothing over a network of no stages', async () => {
    const nodes = [
      step('a', { position: { x: 0, y: 0 } }),
      step('b', { position: { x: 300, y: 0 } }),
    ];
    const page = await editor({ stages: false, nodes });
    choose(page, 'a').element.focus();
    expect(press('ArrowRight')).toBe(false);
    expect(press('Tab')).toBe(false);
  });
});

describe('Tab over stages', () => {
  it('stops at one box of a stage, with its controls, and then goes on to the next stage', async () => {
    const page = await editor();
    choose(page, 'a').element.focus();
    // From the title of a box to its own controls, the browser moves the focus.
    expect(press('Tab')).toBe(false);
    page.find<HTMLElement>('[aria-label="Display a"]').element.focus();
    expect(press('Tab')).toBe(true);
    expect(focused()).not.toBe('b');
    expect(document.activeElement!.closest('[data-node]')).toBeNull();
  });

  it('comes back to the box of the stage that had the focus last', async () => {
    const page = await editor();
    choose(page, 'c').element.focus();
    page.find<HTMLElement>('[aria-label="Nodes in first"]').element.focus();
    title(page, 'first').element.focus();
    expect(press('Tab')).toBe(true);
    expect(focused()).toBe('c');
    expect(press('Tab', { shiftKey: true })).toBe(true);
    expect(focused()).toBe('title of first');
  });

  it('leaves the network past its last box, with the view and the kept box as they were', async () => {
    const nodes = [step('only', { kind: 'stage', nodes: [step('a'), step('b')] })];
    const page = await editor({ nodes, expanded: ['only'], opensOn: 'only' });
    page.find<HTMLElement>('[aria-label="Display a"]').element.focus();
    // Vue Flow's own link is the last stop, where the network shows it.
    const link = page.find<HTMLElement>('.vue-flow__attribution a').element;
    expect(press('Tab')).toBe(true);
    expect(document.activeElement).toBe(link);
    link.remove();
    page.find<HTMLElement>('[aria-label="Display a"]').element.focus();
    // The focus goes to the last control, and the browser's own Tab leaves from there.
    expect(press('Tab')).toBe(false);
    expect(focused()).toBe('Display b');
    title(page, 'only').element.focus();
    press('Tab');
    expect(focused()).not.toBe('b');
  });

  it('passes over the ports, where the app keeps the wires as they are', async () => {
    const page = await editor();
    const tabStop = (name: string) => page.find(`[aria-label="${name}"]`).attributes('tabindex');
    expect(tabStop('Input of a')).toBe('-1');
    expect(tabStop('Output of a')).toBe('-1');
  });

  it('takes the first box again once the box that had the focus has gone', async () => {
    const page = await editor();
    choose(page, 'c').element.focus();
    const [first, second] = NODES;
    await page.setProps({ nodes: [{ ...first!, nodes: first!.nodes!.slice(0, 2) }, second!] });
    title(page, 'first').element.focus();
    // The first box comes next by itself, so the browser moves the focus.
    expect(press('Tab')).toBe(false);
  });
});
