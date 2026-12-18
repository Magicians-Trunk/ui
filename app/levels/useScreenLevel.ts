import {
  firstLevel,
  isLevel,
  levelAttribute,
  levelsMeta,
  mirroredPresentations,
  presentationFor,
} from './levels.ts';
import type { Level } from './levels.ts';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from '#imports';

/** Where a dashboard keeps its level. Storage is per origin, so each SERVICE has its own. */
const savedLevel = 'magicians-level';

/** Whether the desktop app holds this page: its preload script gives its pages `window.trunk`. */
export const inTheApp = () => Reflect.get(globalThis, 'trunk') !== undefined;

/**
 * A dashboard's level in a plain browser. In the desktop app the frame keeps it for each panel,
 * one to a SERVICE. Here the dashboard keeps its own, the same way. The server cannot tell which
 * of the two it is, so `place` is `loading` until the page is in the browser.
 */
export function useScreenLevel() {
  const route = useRoute();
  const place = ref<'loading' | 'app' | 'browser'>('loading');
  const level = ref<Level>(firstLevel);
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
    level.value = picked;
    localStorage.setItem(savedLevel, picked);
  }

  onMounted(() => {
    if (inTheApp()) {
      place.value = 'app';
      return;
    }
    const saved = localStorage.getItem(savedLevel) ?? '';
    if (isLevel(saved)) {
      level.value = saved;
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
    /** Sets the dashboard's level, and keeps it for the next visit. */
    pick,
  };
}
