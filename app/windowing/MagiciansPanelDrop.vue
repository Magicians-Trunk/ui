<script setup lang="ts">
/**
 * Where a carried panel will land, while the person drags it: the place it will take, the mark
 * between the tabs it will join, and what the drop will do, in words beside the pointer, as the
 * Trunk's frame shows its own drops. It stands over the window and takes no pointer. While the
 * pointer is over another window of the app's, the words show in that window instead: each window
 * of its own draws one with its `window` name, which shows only the words, by where the pointer is
 * on the screen.
 */
import { computed, useTemplateRef } from 'vue';
import type { DropPicture } from './drag.ts';
import { placed } from './press.ts';
import { metrics } from './sizes.ts';

const props = defineProps<{
  picture: DropPicture;
  /** The name of the window of its own this one draws in. With nothing said, the app's window. */
  window?: string;
}>();

const drop = useTemplateRef<HTMLElement>('drop');

/** Whether the words show in this window: the one under the pointer. */
const here = computed(() => props.picture.away?.window === props.window);

/** The pointer in this window's page: as the drag saw it, or by the screen in a window of its own. */
const pointer = computed(() => {
  const view = drop.value?.ownerDocument.defaultView;
  if (props.window === undefined || !view) {
    return props.picture.pointer;
  }
  // The words show here only while the pointer is over this window, so the drag says where.
  const { screenX, screenY } = props.picture.away!;
  const bar = view.outerHeight - view.innerHeight;
  return { x: screenX - view.screenX, y: screenY - view.screenY - bar };
});

/** Where the words start: right of the pointer and below it, by the text size of this window. */
const wordsAt = computed(() => {
  const from = (at: number) => `calc(${at}px + ${metrics.dropWords}rem)`;
  return { left: from(pointer.value.x), top: from(pointer.value.y) };
});
</script>

<template>
  <div ref="drop" class="pointer-events-none fixed inset-0 z-50" data-testid="panel-drop">
    <template v-if="window === undefined">
      <div
        v-if="picture.rect"
        class="absolute rounded border-2 border-primary bg-primary/15"
        :style="placed(picture.rect)"
      />
      <div
        v-if="picture.marker"
        class="absolute rounded bg-primary"
        :style="placed(picture.marker)"
      />
    </template>
    <p
      v-if="here"
      class="absolute rounded bg-inverted px-2 py-1 text-xs text-inverted shadow"
      role="status"
      :style="wordsAt"
    >
      {{ picture.title }}: {{ picture.says }}
    </p>
  </div>
</template>
