<script setup lang="ts">
/**
 * The ordered rows of a list node. Each row has its own bypass flag, or an On switch where the
 * node's kind carries no flags. A row's grip moves it in the list. The chevron of a row with
 * settings of its own folds it open to show them. Over stages, a press on a row's name lights its path. Where the person can't
 * change the list, each control stays, `aria-disabled`, and its tooltip says why.
 */
import { UIcon } from '#components';
import { computed, inject, shallowRef, useTemplateRef } from 'vue';
import { useKept } from '../jsonforms/row.ts';
import MagiciansNativeCheckbox from '../native-controls/MagiciansNativeCheckbox.vue';
import { DISABLED_LOOK } from '../theme/disabled-look.ts';
import { editorContextKey } from './editor-context.ts';
import NodeEditorForm from './NodeEditorForm.vue';
import NodeEditorGrip from './NodeEditorGrip.vue';
import { useRowMove } from './row-move.ts';
import { headingsOf, markedIn, saysOf } from './settings-form.ts';
import type { NodeRow } from './types.ts';

const props = defineProps<{
  node: string;
  /** The label of the node, as the words of a move say it. */
  nodeLabel: string;
  rows: NodeRow[];
  /** Whether each row has a bypass flag, rather than an On switch. */
  flags: boolean;
  /** Why the node can't be used, where it can't. */
  unavailable: string | undefined;
}>();
const editor = inject(editorContextKey)!;
const reason = computed(() => props.unavailable ?? editor.readOnly);
/** The ids of the rows that show their settings. */
const opened = shallowRef<string[]>([]);
function toggle(row: string) {
  opened.value = opened.value.includes(row)
    ? opened.value.filter((each) => each !== row)
    : [...opened.value, row];
}
/** The options with a mark that each row sets, by its id, while the marks show. */
const marked = computed(
  () =>
    new Map(
      props.rows.map(({ id, settings }) => [
        id,
        settings === undefined || editor.marked === undefined ? [] : markedIn(settings),
      ]),
    ),
);
/** What a press on a row's chevron does, and then why each mark is there. */
function toggles({ id }: NodeRow): string {
  const does = `${opened.value.includes(id) ? 'Folds' : 'Opens'} the settings of this row`;
  const its = marked.value.get(id)!;
  return its.length === 0 ? does : `${does}\n${saysOf(its, Infinity)}`;
}
/** The rows of a list row's form, with no headings. */
const controlsOf = (settings: NonNullable<NodeRow['settings']>) =>
  headingsOf(settings).flatMap(({ controls }) => controls);

const { shown, lift, carry, step, drop, back } = useRowMove(
  props,
  useTemplateRef<HTMLElement>('list'),
  editor,
);
const styleOf = (place: number) =>
  shown.value && { transform: `translateY(${shown.value.shifts[place]}px)` };

/** Whether each row is on the lit path. The list draws again only where that changes. */
const litRows = useKept(() => props.rows.map(({ id }) => editor.litItem(props.node, id)));
const pressed = computed(() => props.rows.find(({ id }) => editor.isPressed(props.node, id))?.id);
</script>

<template>
  <ol
    ref="list"
    class="nodrag relative flex flex-col border-t border-default text-xs"
    :class="{ nowheel: !editor.stages }"
  >
    <li
      v-for="(row, place) in props.rows"
      :key="row.id"
      :class="{
        'relative z-10 bg-elevated shadow-lg': shown?.row === row.id,
        'motion-safe:transition-transform': shown?.row !== undefined && shown.row !== row.id,
        'bg-primary/15': pressed === row.id,
      }"
      :style="styleOf(place)"
      :data-item="row.id"
      :data-on="litRows[place] || undefined"
    >
      <div class="flex items-center gap-1 ps-1 pe-2 py-0.5">
        <NodeEditorGrip
          class="h-5 w-4"
          :label="row.label"
          :carried="shown?.row === row.id"
          :reason="reason"
          @lift="lift(place, $event)"
          @carry="carry(row.id, $event)"
          @step="step"
          @drop="drop(row.id)"
          @back="back(row.id, $event)"
        />
        <button
          v-if="row.settings"
          type="button"
          class="shrink-0 rounded-sm p-0.5 hover:bg-elevated"
          :aria-label="`Settings of ${row.label}`"
          :aria-expanded="opened.includes(row.id)"
          :title="toggles(row)"
          @click="toggle(row.id)"
        >
          <UIcon
            :name="opened.includes(row.id) ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
            class="block size-3"
          />
        </button>
        <button
          v-if="editor.stages"
          type="button"
          class="min-w-0 flex-1 truncate rounded-sm text-left hover:bg-elevated"
          :class="{ 'line-through': row.bypassed }"
          :aria-pressed="pressed === row.id"
          :title="`${row.label}\nLights the path of this row`"
          @click="editor.light(props.node, row.id)"
        >
          {{ row.label }}
        </button>
        <span
          v-else
          class="min-w-0 flex-1 truncate"
          :class="{ 'line-through': row.bypassed }"
          :title="row.label"
        >
          {{ row.label }}
        </span>
        <span
          v-if="marked.get(row.id)!.length > 0"
          class="shrink-0 rounded-full bg-warning/15 px-1.5"
          :title="saysOf(marked.get(row.id)!, Infinity)"
          data-count
          >{{ marked.get(row.id)!.length }} {{ editor.marked }}</span
        >
        <MagiciansNativeCheckbox
          v-if="!props.flags"
          :aria-label="`${row.label}: On`"
          :model-value="!row.bypassed"
          :reason="reason"
          size="xs"
          switch
          title="Turns the row on or off, and keeps its settings"
          @update:model-value="editor.bypassRow(props.node, row)"
        />
        <button
          v-else
          type="button"
          class="rounded px-1 font-bold"
          :class="[
            DISABLED_LOOK,
            row.bypassed ? 'bg-warning text-inverted' : 'bg-accented text-muted',
          ]"
          :aria-label="`Bypass ${row.label}`"
          :aria-pressed="row.bypassed"
          :aria-disabled="reason === undefined ? undefined : 'true'"
          :title="reason ?? 'Bypasses the row, so the list runs without it'"
          @click="reason === undefined && editor.bypassRow(props.node, row)"
        >
          B
        </button>
      </div>
      <div v-if="row.settings && opened.includes(row.id)" class="ps-6 pe-2 pb-1">
        <NodeEditorForm
          :settings="row.settings"
          :controls="controlsOf(row.settings)"
          :columns="1"
          :locked="reason"
          @change="(name, value) => editor.set({ node: props.node, row: row.id, name, value })"
        />
      </div>
    </li>
    <li
      v-if="shown?.slot"
      role="presentation"
      class="pointer-events-none absolute inset-x-0 rounded-sm border border-dashed border-primary bg-primary/10"
      :style="shown.slot"
      data-move-slot
    />
  </ol>
</template>
