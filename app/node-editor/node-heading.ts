import { h } from 'vue';
import type { FunctionalComponent } from 'vue';

/**
 * Puts a heading around the name of a node that has a `heading` level, for a screen reader's list of
 * headings. The heading draws no box of its own, so the name looks as that of any other node.
 */
export const NodeHeading: FunctionalComponent<{ level: number | undefined }> = (
  { level },
  { slots },
) => (level === undefined ? slots.default?.() : h(`h${level}`, { class: 'contents' }, slots));
/** The names of the props that the heading takes. */
NodeHeading.props = ['level'];
