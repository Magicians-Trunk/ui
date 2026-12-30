<script setup lang="ts">
/**
 * The button that chooses a node, in the network and in its list form: the node's label, its
 * state for a screen reader, its detail and its mark, whether its step runs back, and while the marks
 * show, how many of its options carry one. What a press and each key do is
 * `useNodeChoice`'s. A node the person can't use keeps it, `aria-disabled`, with why in its tooltip, and the way that
 * its step runs.
 * Where the network is zoomed out so far that a box shows only its title, the button covers the box
 * and shows only the label and the count of the marks, at the font sizes given.
 */
import { UIcon } from '#components';
import { computed, inject } from 'vue';
import { DISABLED_LOOK } from '../theme/disabled-look.ts';
import { editorContextKey } from './editor-context.ts';
import { useNodeChoice } from './node-choice.ts';
import { markedOf, saysOf } from './settings-form.ts';
import { TITLE_LINE } from './title-fit.ts';
import type { EditorNode, NodeKind, RunsBack } from './types.ts';

const props = defineProps<{
  node: EditorNode;
  kind: NodeKind;
  /** Whether the person can move the node with Alt and an arrow key. */
  movable: boolean;
  /** Whether the node shows in the list form, which has no view to move. */
  listed?: boolean;
  /** The font size of the label alone, where the button shows no more. */
  titleSize?: string;
  /** The font size of the count of the marks, where the button shows only it and the label. */
  countSize?: string;
}>();
const editor = inject(editorContextKey)!;
const { chosen, state, says, choose, keyed } = useNodeChoice(
  () => props,
  editor,
  () => props.movable,
);
const marked = computed(() => (editor.marked === undefined ? [] : markedOf(props.node)));
/** Why each mark is there, which the count's own tooltip says too. */
const why = computed(() => saysOf(marked.value));
const title = computed(() =>
  [
    ...(props.node.does === undefined ? [] : [props.node.does]),
    ...(props.node.unavailable === undefined
      ? [
          says.value,
          ...(marked.value.length === 0
            ? []
            : [`${marked.value.length} ${editor.marked}: ${why.value}`]),
        ]
      : [props.node.unavailable]),
    ...(props.node.runsBackSays === undefined ? [] : [props.node.runsBackSays]),
  ].join('\n'),
);
/** What a node says of the ways its step runs, and its icon. */
const WAYS: Record<RunsBack, { label: string; icon: string }> = {
  both: { label: 'Runs both ways', icon: 'i-lucide-arrow-left-right' },
  part: { label: 'Runs back in part', icon: 'i-lucide-arrow-left-right' },
  no: { label: 'Runs one way only', icon: 'i-lucide-arrow-right' },
};
const way = computed(() => props.node.runsBack && WAYS[props.node.runsBack]);
/** Whether a long label is cut off. It wraps in the list form, and in a card of one height. */
const cut = computed(
  () => props.titleSize === undefined && !props.listed && props.node.height === undefined,
);
const skipped = computed(() => props.node.skippable === true && props.node.bypassed);
</script>

<template>
  <button
    type="button"
    class="min-w-0 text-left"
    data-choose
    :class="[
      DISABLED_LOOK,
      props.titleSize === undefined
        ? 'flex-1 px-2 py-1.5'
        : 'absolute inset-0 flex flex-col items-start p-2',
    ]"
    :aria-pressed="chosen"
    :aria-disabled="props.node.unavailable === undefined ? undefined : 'true'"
    :title="title"
    @click="choose"
    @keydown="keyed"
  >
    <span
      class="block"
      :class="[
        props.node.muted ? 'font-normal' : 'font-semibold',
        props.titleSize === undefined ? 'text-sm' : 'max-w-full',
        cut ? 'truncate' : 'wrap-break-word',
        { 'line-through': skipped },
      ]"
      :style="
        props.titleSize === undefined
          ? undefined
          : { fontSize: props.titleSize, lineHeight: TITLE_LINE }
      "
      >{{ props.node.label }}</span
    >
    <span class="sr-only">, {{ state }}</span>
    <span
      v-if="marked.length > 0"
      class="inline-block rounded-full bg-warning/15 px-[0.5em]"
      :class="{ 'text-xs': props.titleSize === undefined }"
      :style="props.titleSize === undefined ? undefined : { fontSize: props.countSize }"
      :title="why"
      data-count
      >{{ marked.length }} {{ editor.marked }}</span
    >
    <template v-if="props.titleSize === undefined">
      <span v-if="props.node.detail" class="block truncate text-xs text-muted">
        {{ props.node.detail }}
      </span>
      <span v-if="props.node.mark" class="flex items-center gap-1 text-xs text-muted" data-mark>
        <UIcon name="i-lucide-triangle-alert" class="size-3 shrink-0 text-warning" />
        <span class="truncate">{{ props.node.mark }}</span>
      </span>
      <span
        v-if="way"
        class="flex items-center gap-1 text-xs text-muted"
        :title="props.node.runsBackSays"
        data-runs-back
      >
        <UIcon :name="way.icon" class="size-3 shrink-0" />
        <span>{{ way.label }}</span>
      </span>
    </template>
  </button>
</template>
