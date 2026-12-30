<script setup lang="ts">
/**
 * A node's buttons beside its choose button, in the network and in its list form: a group node's
 * button that opens it, or where the editor expands groups in place, that expands it and collapses
 * it, and the button that runs the action the parent gives in `opens`, or where the parent gives its
 * `address` too, a link there. A node that the person can
 * skip has Skip, which becomes Turn on, and one that they can remove has Remove. A node the person can't use
 * keeps them, `aria-disabled`, with why in their tooltips.
 */
import { UIcon } from '#components';
import ULink from '@nuxt/ui/components/Link.vue';
import { computed, inject } from 'vue';
import { DISABLED_LOOK } from '../theme/disabled-look.ts';
import { editorContextKey } from './editor-context.ts';
import { spokenName } from './network.ts';
import type { EditorNode, NodeKind } from './types.ts';

const props = defineProps<{ node: EditorNode; kind: NodeKind }>();
const editor = inject(editorContextKey)!;
/** Where the node can't be used, `aria-disabled` for each of its buttons. */
const disabled = () => (props.node.unavailable === undefined ? undefined : 'true');
/** Why the person can't remove the node, where they can't. */
const fixed = computed(() => props.node.unavailable ?? editor.readOnly);
/** Why the person can't take the node out, where they can't. */
const unremovable = computed(() => fixed.value ?? props.node.removeUnavailable);
/** Why the person can't skip the node, where they can't. */
const unskippable = computed(() => fixed.value ?? props.node.bypassUnavailable);
const skip = computed(() => (props.node.bypassed ? 'Turn on' : 'Skip'));
/** The look of a button that shows its word. */
const WORDED =
  'my-1 shrink-0 self-start rounded-md border border-default bg-elevated px-2 py-0.5 text-xs hover:bg-accented';
/** Whether the group is expanded in place. */
const expanded = computed(() => editor.expanded.includes(props.node.id));
</script>

<template>
  <button
    v-if="props.kind.form === 'group' && editor.expandInPlace"
    type="button"
    class="px-1 text-muted"
    :class="DISABLED_LOOK"
    :aria-label="`Nodes in ${spokenName(props.node)}`"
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
    :aria-label="`Open ${spokenName(props.node)}`"
    :aria-disabled="disabled()"
    :title="props.node.unavailable ?? 'Opens the group, to show the nodes it holds'"
    @click="props.node.unavailable === undefined && editor.openGroup(props.node.id)"
  >
    <UIcon name="i-lucide-corner-right-down" class="block size-4" />
  </button>
  <!-- A link in the pane that a drag pans, so the browser's own drag of links stays off. -->
  <ULink
    v-if="props.node.address !== undefined && props.node.unavailable === undefined"
    raw
    class="flex items-center px-1 text-muted"
    :to="props.node.address"
    prefetch-on="interaction"
    draggable="false"
    :aria-label="`Show ${spokenName(props.node)}`"
    :title="props.node.opens"
  >
    <UIcon name="i-lucide-arrow-up-right" class="block size-4" />
  </ULink>
  <button
    v-else-if="props.node.opens !== undefined"
    type="button"
    class="px-1 text-muted"
    :class="DISABLED_LOOK"
    :aria-label="`Show ${spokenName(props.node)}`"
    :aria-disabled="disabled()"
    :title="props.node.unavailable ?? props.node.opens"
    @click="props.node.unavailable === undefined && editor.runAction(props.node.id)"
  >
    <UIcon name="i-lucide-arrow-up-right" class="block size-4" />
  </button>
  <span v-if="props.node.skippable || props.node.removable" class="flex shrink-0 gap-1 pe-1">
    <button
      v-if="props.node.skippable"
      type="button"
      :class="[WORDED, DISABLED_LOOK]"
      :aria-label="`${skip} ${spokenName(props.node)}`"
      :aria-disabled="unskippable === undefined ? undefined : 'true'"
      :title="
        unskippable ??
        (props.node.bypassed
          ? 'Runs the step again, with the settings it kept'
          : 'Leaves the step out, and keeps its settings')
      "
      @click="unskippable === undefined && editor.bypass(props.node.id, !props.node.bypassed)"
    >
      {{ skip }}
    </button>
    <button
      v-if="props.node.removable"
      type="button"
      :class="[WORDED, DISABLED_LOOK]"
      :aria-label="`Remove ${spokenName(props.node)}`"
      :aria-disabled="unremovable === undefined ? undefined : 'true'"
      :title="unremovable ?? props.node.removeSays ?? 'Takes the step out, with its settings'"
      @click="unremovable === undefined && editor.remove(props.node.id)"
    >
      Remove
    </button>
  </span>
</template>
