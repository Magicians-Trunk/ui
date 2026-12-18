<script setup lang="ts">
/**
 * A node's buttons beside its choose button, in the network and in its list form: a group node's
 * button that opens it, or where the editor expands groups in place, that expands it and collapses
 * it, and the button that runs the action the parent gives in `opens`. A node the person can't use
 * keeps them, `aria-disabled`, with why in their tooltips.
 */
import { UIcon } from '#components';
import { computed, inject } from 'vue';
import { DISABLED_LOOK } from '../utils/disabled-look.ts';
import { editorContextKey } from './editor-context.ts';
import type { EditorNode, NodeKind } from './types.ts';

const props = defineProps<{ node: EditorNode; kind: NodeKind }>();
const editor = inject(editorContextKey)!;
/** Where the node can't be used, `aria-disabled` for each of its buttons. */
const disabled = () => (props.node.unavailable === undefined ? undefined : 'true');
/** Whether the group is expanded in place. */
const expanded = computed(() => editor.expanded.includes(props.node.id));
</script>

<template>
  <button
    v-if="props.kind.form === 'group' && editor.expandInPlace"
    type="button"
    class="px-1 text-muted"
    :class="DISABLED_LOOK"
    :aria-label="`Nodes in ${props.node.label}`"
    :aria-expanded="expanded"
    :aria-disabled="disabled()"
    :title="
      props.node.unavailable ??
      (expanded
        ? 'Collapses the group back to one node'
        : 'Expands the group in place, to show the nodes it holds')
    "
    @click="props.node.unavailable === undefined && editor.toggle(props.node.id)"
  >
    <UIcon
      :name="expanded ? 'i-lucide-chevrons-down-up' : 'i-lucide-chevrons-up-down'"
      class="block size-4"
    />
  </button>
  <button
    v-else-if="props.kind.form === 'group'"
    type="button"
    class="px-1 text-muted"
    :class="DISABLED_LOOK"
    :aria-label="`Open ${props.node.label}`"
    :aria-disabled="disabled()"
    :title="props.node.unavailable ?? 'Opens the group, to show the nodes it holds'"
    @click="props.node.unavailable === undefined && editor.openGroup(props.node.id)"
  >
    <UIcon name="i-lucide-corner-right-down" class="block size-4" />
  </button>
  <button
    v-if="props.node.opens !== undefined"
    type="button"
    class="px-1 text-muted"
    :class="DISABLED_LOOK"
    :aria-label="`Show ${props.node.label}`"
    :aria-disabled="disabled()"
    :title="props.node.unavailable ?? props.node.opens"
    @click="props.node.unavailable === undefined && editor.runAction(props.node.id)"
  >
    <UIcon name="i-lucide-arrow-up-right" class="block size-4" />
  </button>
</template>
