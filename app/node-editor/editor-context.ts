import type { Dimensions } from '@vue-flow/core';
import type { InjectionKey, ShallowRef } from 'vue';
import type { EditorNode, NetworkDirection, NodeRow, WireEnd } from './types.ts';

/**
 * What the editor gives each of its nodes: its state, and what a node does with the person's
 * presses. Each node reads it, so the editor's props never pass through Vue Flow.
 */
export interface EditorContext {
  readonly direction: NetworkDirection;
  /** The node the person chose. */
  readonly selected: string | undefined;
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
  /** Why a press on an input port can't take off its wires, where it can't. */
  readonly unwireRefusal: string | undefined;
  /** The output port a wire starts from, while the person wires with the keyboard. */
  readonly wireFrom: ShallowRef<WireEnd | undefined>;
  /** Why a wire from `wireFrom` can't end at `to`, where it can't. */
  refusal(to: WireEnd): string | undefined;
  /** The node that a wire which ends at `to` comes from, or none. */
  wiredFrom(to: WireEnd): EditorNode[];
  /** Chooses a node, or with `more` adds it to the nodes chosen, or takes it back out. */
  select(node: string, more: boolean): void;
  /** Opens a group node to the network it holds. */
  openGroup(group: string): void;
  /** Expands a group in place, or collapses it back to one node. */
  toggle(group: string): void;
  /**
   * Takes the size of a node as it draws before it grows, which a group grows from. A grown group
   * gives only its head's height, and keeps the width it had.
   */
  measure(node: string, size: Dimensions | Pick<Dimensions, 'height'>): void;
  /** Forgets the size of a node that the editor no longer draws. */
  forget(node: string): void;
  /** Runs a node's action, which the parent gives in the node's `opens`, for it to act on. */
  runAction(node: string): void;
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
  /** Puts the rows of a list node in the order of the ids in `rows`. */
  reorder(node: string, rows: string[]): void;
}

/** The key that the editor provides its {@link EditorContext} under, and each of its nodes injects. */
export const editorContextKey: InjectionKey<EditorContext> = Symbol('node editor');
