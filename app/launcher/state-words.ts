/** A badge's colour for a state. */
export type StateColor = 'success' | 'info' | 'warning' | 'error' | 'neutral';

/**
 * The person's words for each raw state a SERVICE, The Trunk or a task reports, and its colour.
 * Every badge that shows a state says it this way.
 */
export const stateWords: Readonly<Record<string, { label: string; color: StateColor }>> = {
  running: { label: 'Running', color: 'success' },
  starting: { label: 'Starting up', color: 'info' },
  stopped: { label: 'Stopped', color: 'neutral' },
  broken: { label: 'Broken', color: 'error' },
  error: { label: 'Not answering', color: 'error' },
  done: { label: 'Done', color: 'success' },
  in_progress: { label: 'In progress', color: 'info' },
  planned: { label: 'Planned', color: 'neutral' },
};

/** A state's words. One the map doesn't know shows as it is, in the warning colour. */
export const stateWord = (state: string) =>
  stateWords[state] ?? { label: state, color: 'warning' as const };
