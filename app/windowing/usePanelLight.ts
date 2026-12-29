/**
 * Which editor group is lit, as the pointer or the focus goes over the rows of a list
 * (`MagiciansPanelLight`). It waits for a short rest on a row, so a pointer that passes over the
 * list flashes nothing. From one row to the next the group stays lit, also over the gap between.
 */
import { onScopeDispose, readonly, shallowRef } from 'vue';
import type { Ref } from 'vue';

/** The patterns that the border round a group comes in. */
export type LightPattern = 'solid' | 'dashed' | 'dotted';

/** How long the pointer or the focus rests on a row before its group lights, in milliseconds. */
export const LIGHT_RESTS = 150;
/** How long the group stays lit after the row, so that a gap between two rows darkens nothing. */
export const LIGHT_LINGERS = 80;

/** The light of an app's groups: the place that is lit, and what brings it on. */
export interface PanelLight {
  /** The place that is lit, by the name that the app gives it, while one is. */
  lit: Readonly<Ref<string | undefined>>;
  /** The pointer or the focus is on a row that would change the place `place`, or on no such row. */
  point: (place: string | undefined) => void;
}

/** Lights the place that a press on a row would change, once the pointer or the focus rests there. */
export function usePanelLight(): PanelLight {
  const lit = shallowRef<string>();
  let waiting: ReturnType<typeof setTimeout> | undefined;

  function point(place: string | undefined) {
    clearTimeout(waiting);
    if (place !== undefined && lit.value !== undefined) {
      lit.value = place;
      return;
    }
    const wait = place === undefined ? LIGHT_LINGERS : LIGHT_RESTS;
    waiting = setTimeout(() => (lit.value = place), wait);
  }

  onScopeDispose(() => clearTimeout(waiting));

  return { lit: readonly(lit), point };
}
