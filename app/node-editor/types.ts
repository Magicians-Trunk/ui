import type { JsonSchema, Layout } from '@jsonforms/core';
import type { XYPosition } from '@vue-flow/core';
import type { Mark } from '../jsonforms/row.ts';

/** One port of a node kind, where a wire comes in or goes out. */
export interface NodePort {
  id: string;
  /** The port's name, as a screen reader says it, such as "Input". */
  label: string;
}

/**
 * How a node kind is drawn: a step, a group that holds a network of its own, or a list of ordered
 * rows.
 *
 * @public
 */
export type NodeForm = 'step' | 'group' | 'list';

/** A kind of node: its name, its form and its ports. Each node names its kind by `id`. */
export interface NodeKind {
  id: string;
  /** The kind's name, as a screen reader says it after a node's label. */
  label: string;
  form: NodeForm;
  inputs: NodePort[];
  outputs: NodePort[];
  /**
   * Whether its nodes carry the bypass and display flags, and the rows of a list a bypass flag. With
   * `display`, its nodes carry the display flag alone, beside the Skip button of each `skippable` one.
   * Without a bypass flag, each row of a list has an On switch.
   */
  flags: boolean | 'display';
}

/**
 * One option that a row of a form sets. An option that several rows set, such as one in each of
 * several boxes, has one id in them all, and counts once.
 */
export interface SettingOption {
  id: string;
  /** The option's name, as the count of a box says it beside the option's mark. */
  label: string;
  /** The choices of the row that are the option. With none, the whole row is. */
  choices?: unknown[];
  /** The mark that the option carries, such as one that says it does nothing. */
  mark?: Mark;
}

/**
 * A choice of a row that the person can't pick.
 *
 * @public
 */
export interface UnavailableChoice {
  /** The value of the choice, as the row's schema has it. */
  choice: unknown;
  /** Why the person can't pick it, as a sentence. */
  reason: string;
}

/**
 * The settings of a node, as a form in its box. Each property of the schema is a row: a switch, a
 * list of choices, a field, or with `readOnly`, a text that only says what happens. Its `title` is
 * the row's name, its `description` says what it changes, and its `default` is what the row is
 * compared with.
 *
 * The app never changes this object in place: it gives a new one for each change, since the box
 * reads it again only then. It keeps the object while nothing in it changes, so that the box does
 * not draw again. A value that the person enters shows until the app gives a new object, however
 * long the app takes to save it. To refuse a value, the app gives a new object with the old one.
 */
export interface NodeSettings {
  schema: JsonSchema;
  /**
   * The rows in order, as JSON Forms controls. Each `Group` is a heading that folds, with its rows.
   * With none, every property is a row, under no heading.
   */
  uischema?: Layout;
  /**
   * The value of each row, by its property. A row with none, or with `undefined`, has its default.
   */
  data: Record<string, unknown>;
  /** How many columns the headings stand in. */
  columns?: 1 | 2;
  /** The options that each row sets, by its property, for the marks and their counts. */
  options?: Record<string, SettingOption[]>;
  /** Why the person can't change a row, by its property, where they can't. */
  unavailable?: Record<string, string>;
  /**
   * The choices of a row that the person can't pick, by the row's property. Each stays in the list,
   * dimmed, in reach of the keys and a screen reader, and a pick of it does nothing.
   */
  unavailableChoices?: Record<string, UnavailableChoice[]>;
  /** The search of the rows, which stands above them. */
  search?: FormSearch;
}

/** The search of a form with many rows. */
export interface FormSearch {
  /** The name of the search field, such as "Search the placeholders". */
  label: string;
  /** What the search does, as its tooltip says it. */
  says: string;
  /** The words that find each row, by the row's property. No search finds a row with none. */
  texts: Record<string, string>;
  /** What says how many of the rows match. */
  counted: (count: number, of: number) => string;
  /** What a screen reader hears of the row that Enter takes, by the row's property. */
  takes?: (row: string) => string;
}

/** Which way a node's step runs: back too, back in part, or one way only. */
export type RunsBack = 'both' | 'part' | 'no';

/** One row of a list node, with a bypass of its own. */
export interface NodeRow {
  id: string;
  label: string;
  bypassed: boolean;
  /** The row's own settings, as rows with no headings, which the row folds open to show. */
  settings?: NodeSettings;
}

/**
 * One node of a network. Its id is unique in the whole network, its groups' networks included.
 * A group node holds its own network in `nodes` and `wires`. A list node holds its `rows`, in
 * order.
 */
export interface EditorNode {
  id: string;
  /** The id of its `NodeKind`. */
  kind: string;
  label: string;
  /**
   * The name that a screen reader hears for the node, on its grip, its buttons and its ports, where
   * other nodes have the same label. With none, it hears the label.
   */
  spoken?: string;
  /** What the node's step does, which the tooltip of its button says first. */
  does?: string;
  /** A short line under the label, such as what the node holds. */
  detail?: string;
  /** A mark the node carries, such as one that says another tool runs it differently. */
  mark?: string;
  /**
   * Where the node sits in its network. A stage, and a node inside one, has none: the editor lays
   * them out.
   */
  position?: XYPosition;
  /** The column of its frame that the node stands in, inside a stage: the first at 0, or with none. */
  column?: number;
  /**
   * Whether the columns of a frame are ways apart, such as those of a new and of a changed file. The
   * frame then keeps them where every other frame stacks its boxes in one column.
   */
  waysApart?: boolean;
  /** A stage's colour: any CSS colour. Its frame, its arrow and its step in the step menu take it. */
  colour?: string;
  /** A stage's icon in the step menu, such as `i-lucide-folder`. With none, its number shows. */
  icon?: string;
  /** The node's width in rem, where it draws wider or narrower than the editor's own `w-48`. */
  width?: number;
  /**
   * The height of what the node's card holds, in rem, outside a stage. The card then keeps one size:
   * a long label wraps, what doesn't fit is cut off, and what the app draws can't grow it. A group expanded in place grows
   * from that size. With none, the card is as high as what it holds.
   */
  height?: number;
  /**
   * Whether the person can play with the node's view, which the editor's `view` slot draws. A press
   * there then stays with the view, and the editor emits `play` for it. The network pans with a drag
   * over any other view.
   */
  plays?: boolean;
  /** Whether the list form shows the node's view too, under its name. */
  viewListed?: boolean;
  bypassed: boolean;
  displayed: boolean;
  /** Why the person can't use the node, where they can't. Its controls stay, disabled. */
  unavailable?: string;
  /** Why the person can't bypass the node, where they can't. Its bypass flag stays, disabled. */
  bypassUnavailable?: string;
  /**
   * Whether the node has a Skip button, which sets its bypass flag, and Turn on, which takes it off.
   * A skipped node draws faded, with its label struck through.
   */
  skippable?: boolean;
  /** Whether the node has a Remove button. */
  removable?: boolean;
  /** What Remove does, as its tooltip says it, such as what then follows what. */
  removeSays?: string;
  /** Why the person can't remove the node, where they can't. Its Remove button stays, disabled. */
  removeUnavailable?: string;
  /** Whether the node's step runs back, where the node says so. */
  runsBack?: RunsBack;
  /** What the tooltip says of the way that the step runs, such as why a part of it can't run back. */
  runsBackSays?: string;
  /** The node's settings, as a form in its box. */
  settings?: NodeSettings;
  /** Whether the node draws muted, such as one that no longer counts. */
  muted?: boolean;
  /**
   * What the node's open action does, as its tooltip says it, such as "Opens Code review for docs
   * in a tab". A node with one opens on Enter, and the editor emits `open` for the parent to act.
   */
  opens?: string;
  /**
   * The address of the page that the open action shows. The node's open button is then a link to it,
   * which works as each link of the app does. Enter on the node still has the editor emit `open`.
   */
  address?: string;
  /** The level of the heading that the node's name is, on a page whose nodes are its sections. */
  heading?: 1 | 2 | 3 | 4 | 5 | 6;
  /** Whether the node has a grip, which moves it to the places that the editor's `placesOf` gives. */
  moves?: boolean;
  /** The buttons that add a node: under a box, or after the last box in the first column of a frame. */
  adds?: AddButton[];
  /** What a frame says while its nodes are out of their own order, and the button that puts them back. */
  outOfOrder?: OutOfOrder;
  rows?: NodeRow[];
  nodes?: EditorNode[];
  wires?: EditorWire[];
}

/** A button that adds a node at one place. */
export interface AddButton {
  id: string;
  /** What the button says, such as "Add a step". */
  label: string;
  /** What a press on it does, as its tooltip says it. */
  says: string;
  /** Why the person can't press it, where they can't. The button stays, disabled. */
  unavailable?: string;
}

/**
 * A frame whose nodes are out of their own order.
 *
 * @public
 */
export interface OutOfOrder {
  /** What the mark beside the frame's name says, such as that another tool runs them differently. */
  why: string;
  /** What the button that puts the nodes back in their own order says. */
  label: string;
  /** What a press on that button does, as its tooltip says it. */
  says: string;
}

/** The nodes of one frame at a place of a move. */
export interface FrameOrder {
  /** The id of the frame. */
  frame: string;
  /** The nodes in their order, each in its column. One with no width keeps its own. */
  nodes: Pick<EditorNode, 'id' | 'column' | 'width'>[];
  wires: EditorWire[];
}

/** One place that a node can move to. */
export interface MovePlace {
  id: string;
  /** Where the place is, as the editor says it after the node's name, such as "step 3 of 6". */
  says: string;
  /** Whether the node is at this place now. One place of a move is. */
  now?: boolean;
  /**
   * Why the app would refuse the node here, where it would. The pointer then never lands here. The
   * keys do, and the editor says why.
   */
  refused?: string;
  /** Each frame that the move changes, as it is with the node at this place. */
  frames: FrameOrder[];
}

/** What joins the thing that the person pressed, over stages. The editor lights it, and fades the rest. */
export interface LitPath {
  /** The ids of the boxes and the frames. A frame that holds something lit is lit too. */
  nodes: readonly string[];
  /**
   * The rows of a list, or the items that the app draws in a box, by the id of the box, which
   * lights too. The others of that box fade. All those of a lit box that is not here stay.
   */
  items?: Readonly<Record<string, readonly string[]>>;
  /** The ids of the wires. */
  wires?: readonly string[];
}

/** One end of a wire: a node and one of its ports. */
export interface WireEnd {
  node: string;
  port: string;
}

/** A wire from an output port to an input port. */
export interface EditorWire {
  id: string;
  from: WireEnd;
  to: WireEnd;
  /** What the wire says along it, such as when it carries the output on. */
  label?: string;
  /** Whether the wire draws muted, such as one that no longer counts. */
  muted?: boolean;
}

/**
 * Which way the network runs: inputs on the left and outputs on the right, or top and bottom. Stages
 * follow one another the same way.
 */
export type NetworkDirection = 'right' | 'down';

/**
 * Why a network of stages zooms out no further: every stage shows, or the titles have the least size
 * that a person can read, with some stages past the edge of the pane.
 */
export type ZoomEnd = 'whole' | 'least';

/**
 * Where the person left the view of a network of stages: every stage, or the viewport that they moved
 * it to.
 */
export type StagesPlace =
  | 'every'
  | {
      x: number;
      y: number;
      zoom: number;
      /** Whether the stages ran from top to bottom there. */
      down?: boolean | undefined;
    };
