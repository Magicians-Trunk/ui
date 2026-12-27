/**
 * How the boxes draw while every stage shows. The network then has one zoom. The boxes grow until the
 * stages fill the width of the pane, and every title has one size that a person can read.
 */
import { FAR_ZOOM, STAGE_ROOM, layStages } from './stage-layout.ts';
import type { FarLook, StageLayout } from './stage-layout.ts';
import type { Network } from './network.ts';
import { markedOf } from './settings-form.ts';
import { titleSize } from './title-fit.ts';
import type { EditorNode } from './types.ts';

/** The zoom that shows every stage, just below the one from which the boxes show their forms. */
export const EVERY_ZOOM = FAR_ZOOM - 0.001;

/** The margin on each side of the stages, on the screen, in rem. */
export const EVERY_MARGIN = 0.75;

/** The least and the most that a title takes on the screen, in rem. */
const TITLE_SIZE = { least: 0.75, most: 1.125 };

/** The boxes at every depth, without the frames round them. */
const boxesIn = (nodes: EditorNode[]): EditorNode[] =>
  nodes.flatMap((node) => (node.nodes === undefined ? [node] : boxesIn(node.nodes)));

/**
 * The size of the boxes and of their titles, for a pane of a width in pixels. Where the stages don't
 * fit it at the least size, each stage stacks its boxes in one column. In a pane too narrow for that
 * too, the stages are wider than it.
 */
export function farLook(
  network: Network,
  given: Omit<StageLayout, 'far'>,
  pane: number,
  marked: boolean,
): FarLook {
  const { rem } = given;
  const room = STAGE_ROOM.title;
  const boxes = boxesIn(network.nodes);
  const counts = marked && boxes.some((node) => markedOf(node).length > 0);
  const height = (room.height + (counts ? room.count : 0)) * rem;
  const [least, most] = [TITLE_SIZE.least, TITLE_SIZE.most].map(
    (size) => (size * rem) / EVERY_ZOOM,
  );
  /** How wide the stages are with boxes of a width. */
  const acrossOf = (width: number, stacked: boolean) => {
    const far = { box: { width, height }, title: least!, stacked };
    return layStages(network, { ...given, far }).box.width;
  };
  const narrow = room.least * rem;
  const space = (pane - 2 * EVERY_MARGIN * rem) / EVERY_ZOOM;
  const stacked = acrossOf(narrow, false) > space;
  const across = (width: number) => acrossOf(width, stacked);
  const over = space - across(narrow);
  // Every column of boxes takes the same share of what is left of the pane.
  const columns = (across(narrow + rem) - across(narrow)) / rem;
  const width = columns > 0 && over > 0 ? narrow + over / columns : narrow;
  const margin = room.margin * rem;
  const title = { width: width - margin, height: room.height * rem - margin };
  const fits = Math.min(most!, ...boxes.map(({ label }) => titleSize(label, title)));
  return { box: { width, height }, title: Math.max(least!, fits), stacked };
}
