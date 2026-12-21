<script setup lang="ts">
/**
 * The form of a node's settings, in its box. It first lists, open, every row whose value differs
 * from its default. The other rows sit under their headings, each folded, in one column or two. A
 * row that the person changes keeps its place while the focus is in the form, so it never moves
 * from under the pointer or the keys. It goes to its new place once the focus leaves.
 */
import { computed, inject, shallowRef, toRaw, useTemplateRef, watch } from 'vue';
import { isSame, nameOf } from '../jsonforms/row.ts';
import { editorContextKey } from './editor-context.ts';
import NodeEditorForm from './NodeEditorForm.vue';
import NodeEditorHeading from './NodeEditorHeading.vue';
import { changedIn, headingsOf, inColumns, partsOf } from './settings-form.ts';
import type { Heading } from './settings-form.ts';
import type { NodeSettings } from './types.ts';

const props = defineProps<{
  node: string;
  settings: NodeSettings;
  /** Why the person can't change the settings, where they can't. */
  locked: string | undefined;
}>();
const editor = inject(editorContextKey)!;
const root = useTemplateRef<HTMLElement>('root');
const settings = computed(() => toRaw(props.settings));
const columns = computed(() => settings.value.columns ?? 1);
const changed = computed(() => changedIn(settings.value));
/** The rows listed first, which follow `changed` while the focus is out of the form. */
const first = shallowRef(changed.value);
const parts = computed(() => partsOf(headingsOf(settings.value), first.value));
const rest = computed(() => inColumns(parts.value.rest, columns.value));

function settle() {
  const away = root.value?.contains(document.activeElement) === false;
  if (away && !isSame(first.value, changed.value)) {
    first.value = changed.value;
  }
}
watch(changed, () => editor.afterPress(settle), { flush: 'post' });
/** Lists the rows anew as the focus leaves the form, and not as the window loses it. */
function left({ relatedTarget }: FocusEvent) {
  const stays = relatedTarget instanceof Node && root.value!.contains(relatedTarget);
  if (!stays && document.hasFocus()) {
    editor.afterPress(settle);
  }
}

/** The rows that differ show from the start, and every other heading is folded. */
const firstOpen = shallowRef(true);
const opened = shallowRef<string[]>([]);
function open(label: string, now: boolean) {
  opened.value = now ? [...opened.value, label] : opened.value.filter((each) => each !== label);
}
const namesOf = ({ controls }: Pick<Heading, 'controls'>) => controls.map(nameOf);
const change = (name: string, value: unknown) => editor.set({ node: props.node, name, value });
</script>

<template>
  <div
    ref="root"
    class="nodrag flex flex-col gap-1 border-t border-default px-2 py-1.5 text-xs"
    data-node-settings
    @focusout="left"
  >
    <NodeEditorHeading
      v-if="parts.changed.length > 0"
      v-model:open="firstOpen"
      label="Not the default"
      :settings="settings"
      :names="namesOf({ controls: parts.changed })"
    >
      <NodeEditorForm
        :settings="settings"
        :controls="parts.changed"
        :columns="columns"
        :locked="props.locked"
        @change="change"
      />
    </NodeEditorHeading>
    <div class="grid items-start gap-x-6" :class="{ 'grid-cols-2': columns > 1 }">
      <div v-for="(column, at) in rest" :key="at" class="min-w-0">
        <template v-for="heading in column" :key="heading.label">
          <NodeEditorHeading
            v-if="heading.label !== undefined"
            :open="opened.includes(heading.label)"
            :label="heading.label"
            :settings="settings"
            :names="namesOf(heading)"
            @update:open="open(heading.label, $event)"
          >
            <NodeEditorForm
              :settings="settings"
              :controls="heading.controls"
              :columns="1"
              :locked="props.locked"
              @change="change"
            />
          </NodeEditorHeading>
          <NodeEditorForm
            v-else
            :settings="settings"
            :controls="heading.controls"
            :columns="1"
            :locked="props.locked"
            @change="change"
          />
        </template>
      </div>
    </div>
  </div>
</template>
