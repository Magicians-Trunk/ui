/**
 * The lit path over stages. A press lights the path of what it is on: a box, or a row or an item in
 * it. A second press on it puts the light out. The app says what joins it, and each box, row, item
 * and wire reads whether it is on the path.
 */
import { computed } from 'vue';
import type { Ref } from 'vue';
import { isElement } from '../windowing/follow-press.ts';
import { useOnPage } from '../windowing/on-page.ts';
import type { EditorNode, LitPath } from './types.ts';

/** The inputs that take no text, so Escape in one is free. */
const NO_TEXT = [
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
];

/** What takes text or opens a list, so Escape in it is its own. */
const FIELDS = [
  `input:not(${NO_TEXT.map((type) => `[type=${type}]`).join(', ')})`,
  'select',
  'textarea',
  '[role=combobox]',
  '[contenteditable]:not([contenteditable=false])',
].join(', ');

/** What does a job of its own in a box, so a press on it lights nothing. */
const CONTROLS = `${FIELDS}, input, button, a, label, summary`;

/** Reads the thing that a press is on: a box, or a row or an item in it, or nothing for a control. */
function pressedOn({ target }: Event): { node: string; item: string | undefined } | undefined {
  if (!isElement(target) || target.closest(CONTROLS) !== null) {
    return undefined;
  }
  const node = target.closest('[data-node]')?.getAttribute('data-node');
  if (typeof node !== 'string') {
    return undefined;
  }
  return { node, item: target.closest('[data-item]')?.getAttribute('data-item') ?? undefined };
}

/** Whether a key goes to a field, which has its own use for it. */
export const inField = ({ target }: Event) => isElement(target) && target.matches(FIELDS);

/**
 * Hears Escape while nothing on the page has the focus, as after a click on a box. An editor that
 * does not show hears nothing.
 */
export function useEscapeOnPage(
  pane: Readonly<Ref<HTMLElement | null>>,
  escaped: (event: KeyboardEvent) => void,
) {
  useOnPage(pane, ({ body, defaultView }) => {
    const heard = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && event.target === body && pane.value!.checkVisibility()) {
        escaped(event);
      }
    };
    defaultView!.addEventListener('keydown', heard);
    return () => defaultView!.removeEventListener('keydown', heard);
  });
}

/** The path that the app lights, and the thing that the person pressed. */
export function useLitPath(
  props: { lit?: LitPath },
  selected: Readonly<Ref<string | undefined>>,
  item: Ref<string | undefined>,
) {
  const items = computed(
    () =>
      new Map(Object.entries(props.lit?.items ?? {}).map(([node, ids]) => [node, new Set(ids)])),
  );
  const nodes = computed(() => new Set(props.lit?.nodes));
  const wires = computed(() => new Set(props.lit?.wires));
  const litNode = (node: string) => nodes.value.has(node) || items.value.has(node);
  const litWithin = ({ id, nodes: held = [] }: EditorNode): boolean =>
    litNode(id) || held.some(litWithin);
  return {
    /** Whether the person pressed this box, or this row or item of it. */
    isPressed: (node: string, its?: string) => selected.value === node && item.value === its,
    /** Whether a box is on the path. */
    litNode,
    /** Whether a node, or anything that it holds, is on the path. */
    litWithin,
    /** Whether only some of what a box holds is on the path. */
    litInPart: (node: string) => items.value.has(node),
    /** Whether a row or an item of a box is on the path. */
    litItem: (node: string, its: string) => items.value.get(node)?.has(its) === true,
    /** Whether a wire is on the path. */
    litWire: (wire: string) => wires.value.has(wire),
  };
}

/** What the person chose: a box, a row or an item in it, and the boxes beside it. */
export interface Chosen {
  /** The node. */
  selected: Ref<string | undefined>;
  /** The row or the item in the node. */
  item: Ref<string | undefined>;
  /** The other nodes chosen beside it. */
  also: Ref<string[]>;
}

/** What a press reads of the editor, and what it asks of it. */
export interface PressedEditor {
  /** The node with an id, where the editor draws it. */
  nodeOf: (id: string) => EditorNode | undefined;
  /** Whether two nodes sit in different networks. */
  apart: (one: string, other: string) => boolean;
  /** Shows a box at a size to read. */
  showBox: (box: string) => void;
  /** Says on the line at the foot what the app does, and no more what the last move did. */
  said: () => unknown;
}

/**
 * Tells a press of one thing from a press that began on another. The browser sends the click of a
 * press from one row to another to the box that holds both.
 */
function useWholePress() {
  /** What the last press of the pointer began on, until its click. */
  let beganOn: ReturnType<typeof pressedOn>;

  /** Remembers what a press began on, for the click that it ends in. */
  function began(event: PointerEvent) {
    beganOn = pressedOn(event);
  }

  /** Whether a click is of a press that began on the same thing, or of no pointer at all. */
  function isWhole({ detail }: MouseEvent, on: NonNullable<ReturnType<typeof pressedOn>>) {
    const from = beganOn;
    beganOn = undefined;
    return detail === 0 || (from?.node === on.node && from.item === on.item);
  }

  return { began, isWhole };
}

/** The nodes chosen beside another, with a node added, or taken out where it is one of them. */
const withOther = (also: string[], node: string) =>
  also.includes(node) ? also.filter((other) => other !== node) : [...also, node];

/**
 * What each press chooses. Over stages, it lights the path of what it is on, or puts the light out.
 */
export function usePresses(
  props: { stages: boolean; chooseSeveral: boolean },
  { selected, item, also }: Chosen,
  isPressed: (node: string, its?: string) => boolean,
  editor: PressedEditor,
) {
  /** The box that the person last zoomed to by its title. */
  let zoomedTo: string | undefined;
  const { began, isWhole } = useWholePress();

  /** Lets go of every node chosen besides `selected`. */
  function letGoOfOthers() {
    if (also.value.length > 0) {
      also.value = [];
    }
  }

  /** Chooses one thing: a box, or a row or an item in it, or nothing. */
  function press(node: string | undefined, its?: string) {
    selected.value = node;
    item.value = its;
    letGoOfOthers();
    zoomedTo = undefined;
    editor.said();
  }

  /** Lights the path of a box, or of a row or an item in it, or puts it out on a second press. */
  function light(node: string, its?: string) {
    const isLit = isPressed(node, its);
    press(isLit ? undefined : node, isLit ? undefined : its);
  }

  /** Zooms to a box and lights its path, or puts it out on a second press of its title. */
  function pressTitle(node: string) {
    if (zoomedTo === node && isPressed(node)) {
      press(undefined);
    } else {
      press(node);
      zoomedTo = node;
      editor.showBox(node);
    }
  }

  /**
   * Chooses a node. With `more`, where the parent takes several, Shift-click or Command-click,
   * Ctrl-click off the Mac, adds it to the nodes chosen, or takes it back out. Otherwise, or across
   * networks, the node alone is chosen.
   */
  function choose(node: string, more: boolean) {
    const chosen = selected.value;
    const beside = more && props.chooseSeveral && chosen !== undefined && chosen !== node;
    const alone = !beside || editor.apart(chosen, node);
    if (!alone) {
      also.value = withOther(also.value, node);
    } else if (props.stages) {
      pressTitle(node);
    } else {
      selected.value = node;
      letGoOfOthers();
    }
  }

  /** Lights the path of what a click is on, where no control of its own took it. */
  function clicked(event: MouseEvent) {
    const on = props.stages ? pressedOn(event) : undefined;
    if (
      on !== undefined &&
      isWhole(event, on) &&
      editor.nodeOf(on.node)!.unavailable === undefined
    ) {
      light(on.node, on.item);
    }
  }

  return {
    /** Lets go of every chosen node, on a click on the empty pane, which puts the light out. */
    letGo: () => press(undefined),
    /** Lights the path of a box, or of a row or an item in it, or puts it out on a second press. */
    light,
    /** Chooses a node, or over stages, zooms to the box and lights its path. */
    choose,
    /** Remembers what a press began on. */
    began,
    /** Lights the path of what a click is on, where no control of its own took it. */
    clicked,
  };
}
