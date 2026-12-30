import type { Dimensions, Rect, XYPosition } from '@vue-flow/core';
import type { InjectionKey, ShallowRef } from 'vue';
import type { Carrying } from './edge-pan.ts';
import type { EditorNode, NetworkDirection, NodeRow, WireEnd } from './types.ts';

/**
 * Reads the size of a node as it draws before it grows, which a group grows from. A grown group
 * gives only its head's height, and keeps the width it had.
 */
export type SizeOfNode = () => {
  node: string;
  size: Dimensions | Pick<Dimensions, 'height'>;
};

/**
 * What the editor gives each of its nodes: its state, and what a node does with the person's
 * presses. Each node reads it, so the editor's props never pass through Vue Flow.
 */
export interface EditorContext {
  readonly direction: NetworkDirection;
  /** The node the person chose. */
  readonly selected: string | undefined;
  /** Whether the network is of stages, where a press lights the path of what it is on. */
  readonly stages: boolean;
  /** The node that the person carries by its grip. */
  readonly carried: string | undefined;
  /** The other nodes chosen with Shift-click or Command-click, Ctrl-click off the Mac, besides `selected`. */
  readonly also: readonly string[];
  /** Whether Shift-click or Command-click, Ctrl-click off the Mac, chooses more nodes besides the one chosen. */
  readonly chooseSeveral: boolean;
  /** Why the person can't change the network, where they can't. */
  readonly readOnly: string | undefined;
  /** Whether the person can move the nodes. */
  readonly movable: boolean;
  /** Whether a group expands in place, rather than open to the network it holds. */
  readonly expandInPlace: boolean;
  /** The ids of the groups expanded in place. */
  readonly expanded: readonly string[];
  /** Whether each box shows only its title, in a network of stages that is zoomed out. */
  readonly far: boolean;
  /** What the count of the marks says after its number, where the marks show. */
  readonly marked: string | undefined;
  /** Why a press on an input port can't take off its wires, where it can't. */
  readonly unwireRefusal: string | undefined;
  /** The output port a wire starts from, while the person wires with the keyboard. */
  readonly wireFrom: ShallowRef<WireEnd | undefined>;
  /** Why a wire from `wireFrom` can't end at `to`, where it can't. */
  refusal(to: WireEnd): string | undefined;
  /** The node that a wire which ends at `to` comes from, or none. */
  wiredFrom(to: WireEnd): EditorNode[];
  /** Whether the person pressed a box, or a row or an item in it, over stages. */
  isPressed(node: string, item?: string): boolean;
  /** Whether a box is on the lit path. */
  litNode(node: string): boolean;
  /** Whether a node, or anything that it holds, is on the lit path. */
  litWithin(node: EditorNode): boolean;
  /** Whether only some of what a box holds is on the lit path. */
  litInPart(node: string): boolean;
  /** Whether a row or an item of a box is on the lit path. */
  litItem(node: string, item: string): boolean;
  /** Whether a wire is on the lit path. */
  litWire(wire: string): boolean;
  /** Lights the path of a box, or of a row or an item in it, or puts it out on a second press. */
  light(node: string, item?: string): void;
  /** Lifts a node by its grip: with the pointer at a point of the page, or with the keys. */
  lift(node: string, at?: XYPosition): void;
  /** Carries the lifted node along with the pointer. */
  carry(node: string, at: XYPosition): void;
  /** Moves the lifted node to its next place, or to the one before. */
  step(by: 1 | -1): void;
  /** Puts the lifted node down where it is. */
  drop(node: string): void;
  /** Takes the lifted node back to where it was. */
  back(node: string, why?: string): void;
  /** Where a point of the page is in the network. */
  pointAt(at: XYPosition): XYPosition;
  /** Where the corner of a node that the editor draws is in the network. */
  cornerOf(node: string): XYPosition;
  /** The one thing that the person carries: a box or a row of a list. */
  readonly carrying: Carrying;
  /** Pans the network by the least that shows a part of it. */
  show(rect: Rect): void;
  /** The network that the app gave last, which answers each move. */
  readonly given: readonly EditorNode[];
  /** Says something on the line at the foot of the network. */
  say(words: string): void;
  /** Asks for a node at the place that one of the add buttons of a node stands for. */
  add(node: string, button: string): void;
  /** Asks for the nodes of a frame in their own order. */
  putInOrder(frame: string): void;
  /**
   * Chooses a node, or with `more` adds it to the nodes chosen, or takes it back out. Over stages,
   * it also zooms to the box, and a second press lets go of it.
   */
  select(node: string, more: boolean): void;
  /** Opens a group node to the network it holds. */
  openGroup(group: string): void;
  /** Goes to the top of a stage, and with `focus` puts the focus on its name. */
  goTo(stage: string, focus: boolean): void;
  /** Expands a group in place, or collapses it back to one node. */
  toggle(group: string): void;
  /**
   * Measures a node each time its head changes size, until the function it gives back runs. One
   * observer measures every node, so the network takes all their sizes at once.
   */
  measure(head: Element, sizeOf: SizeOfNode): () => void;
  /** Forgets the size of a node that the editor no longer draws. */
  forget(node: string): void;
  /** Runs a node's action, which the parent gives in the node's `opens`, for it to act on. */
  runAction(node: string): void;
  /** Tells the parent of a press or a key in the view of a node that plays. */
  play(node: string): void;
  /** Turns the bypass flag of a node on or off. */
  bypass(node: string, bypassed: boolean): void;
  /** Gives a node the display flag. */
  display(node: string): void;
  /** Moves a node by this much. */
  move(node: string, by: { x: number; y: number }): void;
  /** Starts a wire at an output port, or ends the one started at an input port. */
  wire(end: WireEnd, input: boolean): void;
  /** Turns the bypass of one row of a list node on or off. */
  bypassRow(node: string, row: NodeRow): void;
  /** Asks for another value of one of a node's settings, or of those of a row of a list node. */
  set(setting: { node: string; row?: string; name: string; value: unknown }): void;
  /** Asks for a node to go. */
  remove(node: string): void;
  /** Runs `then` now, or once the press under way in the editor has ended with its click. */
  afterPress(then: () => void): void;
  /** Puts the rows of a list node in the order of the ids in `rows`. */
  reorder(node: string, rows: string[]): void;
}

/** The key that the editor provides its {@link EditorContext} under, and each of its nodes injects. */
export const editorContextKey: InjectionKey<EditorContext> = Symbol('node editor');

/** What the forms and the lists of nodes take of the editor around them, or of a page of forms. */
export type FormContext = Pick<
  EditorContext,
  | 'stages'
  | 'readOnly'
  | 'far'
  | 'marked'
  | 'given'
  | 'carrying'
  | 'isPressed'
  | 'litItem'
  | 'light'
  | 'pointAt'
  | 'cornerOf'
  | 'show'
  | 'say'
  | 'bypassRow'
  | 'set'
  | 'afterPress'
  | 'reorder'
> & {
  /** The height of the view at a size to read, in rem. None on a page of forms, which has no view. */
  height?: () => number;
  /** Whether a node is in the view, or near it, so its rows draw. */
  inView(node: string): boolean;
  /** The row of a node's form that the page asks to see, until its form shows it. */
  readonly asked: ShallowRef<AskedRow | undefined>;
  /** What a press on a row that only shows a text does, where the page takes one. */
  readonly press?: {
    /** What a press on the row of this name does, in words, or none where the page takes no press on it. */
    says: (name: string) => string | undefined;
    /** Does what a press on the row of this name does. */
    run: (node: string, name: string) => void;
  };
};

/** One row of a node's form, by its property. */
export interface AskedRow {
  node: string;
  name: string;
}

/** The key that the editor, or a page of forms, provides its {@link FormContext} under. */
export const formContextKey: InjectionKey<FormContext> = Symbol('node forms');
