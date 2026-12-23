import {
  firstLevel,
  isLevel,
  levelIds,
  levelAttribute,
  levelsMeta,
  mirroredPresentations,
  presentationFor,
} from './levels.ts';
import type { Level, LevelsNotOffered } from './levels.ts';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from '#imports';

/** Where a dashboard keeps its level. Storage is per origin, so each SERVICE has its own. */
const savedLevel = 'magicians-level';

/** The level kept from the last visit, or none where the browser blocks storage. */
function kept() {
  try {
    return localStorage.getItem(savedLevel) ?? '';
  } catch {
    return '';
  }
}

/** Keeps a level for the next visit. Where the browser blocks storage, it holds for this one. */
function keep(level: Level) {
  try {
    localStorage.setItem(savedLevel, level);
  } catch {
    // The level is set on the page, and nothing can keep it.
  }
}

/** Whether the desktop app holds this page: its preload script gives its pages `window.trunk`. */
export const inTheApp = () => Reflect.get(globalThis, 'trunk') !== undefined;

/**
 * A dashboard's level in a plain browser. In the desktop app the frame keeps it for each panel,
 * one to a SERVICE. Here the dashboard keeps its own, the same way. The server cannot tell which
 * of the two it is, so `place` is `loading` until the page is in the browser. A page that does not
 * offer the level that the person chose shows the nearest one that it offers, the simpler on a tie,
 * and the choice stays. A page that offers none shows the choice.
 */
export function useScreenLevel(notOffered: () => LevelsNotOffered) {
  const route = useRoute();
  const place = ref<'loading' | 'app' | 'browser'>('loading');
  /** The level that the person chose, which this page may not offer. */
  const chosen = ref<Level>(firstLevel);
  const level = computed(() =>
    presentationFor(
      chosen.value,
      levelIds.filter((id) => notOffered()[id] === undefined),
    ),
  );
  const declared = ref<Level[]>([]);
  const pageFollows = computed(() => declared.value.length > 0);
  const presentation = computed(() =>
    presentationFor(level.value, pageFollows.value ? declared.value : mirroredPresentations),
  );

  function readDeclared() {
    const meta = document.querySelector(`meta[name="${levelsMeta}"]`);
    declared.value = (meta?.getAttribute('content') ?? '').split(/\s+/).filter(isLevel);
  }

  function pick(picked: Level) {
    chosen.value = picked;
    keep(picked);
  }

  onMounted(() => {
    if (inTheApp()) {
      place.value = 'app';
      return;
    }
    const saved = kept();
    if (isLevel(saved)) {
      chosen.value = saved;
    }
    readDeclared();
    watch(() => route.path, readDeclared, { flush: 'post' });
    place.value = 'browser';
  });
  watch([place, presentation], () => {
    if (place.value === 'browser') {
      document.documentElement.setAttribute(levelAttribute, presentation.value);
    }
  });

  return {
    place,
    level,
    presentation,
    pageFollows,
    /** Sets the dashboard's level, and keeps it for the next visit where the browser can. */
    pick,
  };
}
