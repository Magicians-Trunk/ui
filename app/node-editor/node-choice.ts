/**
 * What a press on a node's choose button does, in the network and in its list form alike. A press
 * chooses the node. Where the editor takes several, Shift with a press, or Command on a Mac and
 * Ctrl off it, chooses it beside the others, and so does Shift-Enter. Enter runs the action of a
 * node that has one. Where the node can move, Alt with an arrow key moves it. Over stages, a press
 * also zooms to the box and lights its path.
 */
import { computed } from 'vue';
import type { ComputedRef } from 'vue';
import { onMac } from '../platform/on-mac.ts';
import type { EditorContext } from './editor-context.ts';
import { KEY_STEP } from './network.ts';
import type { EditorNode, NodeKind } from './types.ts';

/** What a press on a node that the person can move does. */
const MOVABLE = 'Chooses the node, and moves it with Alt and an arrow key';

/** What a press on a node over stages does, in the network and in its list form. */
const LIGHTS = {
  network: 'Zooms to the box, and lights its path',
  list: 'Lights the path of the node',
};

/** What a press with Shift, or with Command on a Mac and Ctrl off it, does, and Shift-Enter. */
const several = () =>
  `With Shift or ${onMac() ? 'Command' : 'Ctrl'}, or Shift-Enter, chooses it beside the others, or lets go of it`;

/** Each arrow key and the way it moves a node. */
const ARROWS: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: -KEY_STEP, y: 0 },
  ArrowRight: { x: KEY_STEP, y: 0 },
  ArrowUp: { x: 0, y: -KEY_STEP },
  ArrowDown: { x: 0, y: KEY_STEP },
};

/** A node's choose button: what it says of the node, and what a press or a key on it does. */
export interface NodeChoice {
  /** Whether the node is chosen, alone or beside others. */
  chosen: ComputedRef<boolean>;
  /** The node's state after its name, as a screen reader says it. */
  state: ComputedRef<string>;
  /** What a press on the node does, as its tooltip says it. */
  says: ComputedRef<string>;
  /** Chooses the node, or with the modifier that chooses several, adds it or lets go of it. */
  choose(event: MouseEvent | KeyboardEvent): void;
  /** Runs the node's action, where it has one and the person can use it. */
  runAction(): void;
  /** Does what a key on the button does: chooses, runs the action, or moves the node. */
  keyed(event: KeyboardEvent): void;
}

/**
 * Whether the node is chosen, alone or beside others. Over stages, a press on a row or an item in
 * a node chooses that, and not the node.
 */
export const isChosen = (editor: EditorContext, node: string) =>
  (editor.stages ? editor.isPressed(node) : editor.selected === node) || editor.also.includes(node);

/** What a press on a node does, where `movable` says whether the person can move it there. */
export function useNodeChoice(
  drawn: () => { node: EditorNode; kind: NodeKind; listed?: boolean },
  editor: EditorContext,
  movable: () => boolean,
): NodeChoice {
  const chosen = computed(() => isChosen(editor, drawn().node.id));
  const state = computed(() => {
    const { node, kind } = drawn();
    const out = node.skippable ? 'skipped' : 'bypassed';
    return [kind.label, node.bypassed && out, node.displayed && 'displayed']
      .filter(Boolean)
      .join(', ');
  });
  const says = computed(() => {
    const { node, listed } = drawn();
    const { opens } = node;
    const press = editor.stages ? LIGHTS[listed ? 'list' : 'network'] : 'Chooses the node';
    return [
      movable() ? MOVABLE : press,
      editor.chooseSeveral && several(),
      opens && `${opens} (Enter)`,
    ]
      .filter(Boolean)
      .join('. ');
  });

  function choose(event: MouseEvent | KeyboardEvent) {
    const { node } = drawn();
    if (node.unavailable === undefined) {
      editor.select(node.id, event.shiftKey || (onMac() ? event.metaKey : event.ctrlKey));
    }
  }

  function runAction() {
    const { node } = drawn();
    if (node.opens !== undefined && node.unavailable === undefined) {
      editor.runAction(node.id);
    }
  }

  function keyed(event: KeyboardEvent) {
    const { node } = drawn();
    if (event.shiftKey && event.key === 'Enter') {
      event.preventDefault();
      choose(event);
      return;
    }
    if (event.key === 'Enter' && node.opens !== undefined) {
      event.preventDefault();
      runAction();
      return;
    }
    const by = ARROWS[event.key];
    if (!event.altKey || by === undefined) {
      return;
    }
    event.preventDefault();
    if (movable()) {
      editor.move(node.id, by);
    }
  }

  return { chosen, state, says, choose, runAction, keyed };
}
