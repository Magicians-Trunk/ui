<script setup lang="ts">
/**
 * The form of a node's settings, in its box. It first lists, open, every row whose value differs
 * from its default. The other rows sit under their headings, each folded, in one column or two. A
 * row that the person changes keeps its place while the focus is in the form, so it never moves
 * from under the pointer or the keys. It goes to its new place once the focus leaves. While the
 * box is out of the view or zoomed out, its rows leave the page and their room stays. Where the
 * form has a search, the rows that it finds show open under their headings while it stands. A row
 * that the page asks to see shows, with the focus in its field. Where the page takes a press on the
 * rows that only show a text, each one is a button, and Enter in the search takes the first one that
 * the form shows.
 */
import {
  computed,
  inject,
  nextTick,
  onMounted,
  provide,
  shallowRef,
  toRaw,
  useTemplateRef,
  watch,
} from 'vue';
import { isSame, nameOf, rowPressKey } from '../jsonforms/row.ts';
import { formContextKey } from './editor-context.ts';
import NodeEditorHeading from './NodeEditorHeading.vue';
import NodeEditorRoom from './NodeEditorRoom.vue';
import NodeEditorSearch from './NodeEditorSearch.vue';
import { useRowsAway } from './rows-away.ts';
import { changedIn, fieldOf, foundIn, headingsOf, inColumns, partsOf } from './settings-form.ts';
import type { Heading } from './settings-form.ts';
import type { NodeSettings } from './types.ts';

const props = defineProps<{
  node: string;
  settings: NodeSettings;
  /** Why the person can't change the settings, where they can't. */
  locked: string | undefined;
  /** The width of the box. */
  width: string | undefined;
  /** How many columns the headings stand in, where the page has no room for the settings' own. */
  columns?: 1 | 2;
}>();
const editor = inject(formContextKey)!;
const settings = computed(() => toRaw(props.settings));
const { press } = editor;
const columns = computed(() => props.columns ?? settings.value.columns ?? 1);
const changed = computed(() => changedIn(settings.value));
/** The rows listed first, which follow `changed` while the focus is out of the form. */
const first = shallowRef(changed.value);
const headings = computed(() => headingsOf(settings.value));
/** What the person searches the rows for. */
const words = shallowRef('');
const found = computed(() => foundIn(headings.value, settings.value, words.value));
const countOf = (all: Heading[]) => all.reduce((sum, { controls }) => sum + controls.length, 0);
const parts = computed(() => partsOf(found.value, first.value));
const rest = computed(() => inColumns(parts.value.rest, columns.value));

const root = useTemplateRef<HTMLElement>('root');
const { focused, away, change } = useRowsAway(
  root,
  () => props.node,
  () => settings.value,
);
/** Lists the rows anew, unless the focus is in the form. */
function settle() {
  if (!focused.value && !isSame(first.value, changed.value)) {
    first.value = changed.value;
  }
}
watch([changed, focused], () => editor.afterPress(settle), { flush: 'post' });

/** The heading of the rows that differ from their defaults. */
const NOT_DEFAULT = 'Not the default';
/** The rows that differ show from the start, and every other heading is folded. */
const firstOpen = shallowRef(true);
const opened = shallowRef<string[]>([]);
/** The headings that the person folded since the search last changed, while one stands. */
const folded = shallowRef<string[]>([]);
watch(words, () => (folded.value = []));
const searching = computed(() => words.value.trim() !== '');
const isOpen = (label: string) =>
  searching.value ? !folded.value.includes(label) : opened.value.includes(label);
/** Puts a heading in a list, or takes it out. */
const inList = (list: string[], label: string, now: boolean) =>
  now ? [...list, label] : list.filter((each) => each !== label);
function open(label: string, now: boolean) {
  if (searching.value) {
    folded.value = inList(folded.value, label, !now);
  } else {
    opened.value = inList(opened.value, label, now);
  }
}
const namesOf = ({ controls }: Pick<Heading, 'controls'>) => controls.map(nameOf);

/** The first row that the search finds, shows and takes a press on. */
const next = computed(() => {
  if (press === undefined || !searching.value) {
    return undefined;
  }
  const { changed: differs, rest: others } = parts.value;
  const shown = others.filter(({ label }) => label === undefined || isOpen(label));
  return [...(firstOpen.value ? differs.map(nameOf) : []), ...shown.flatMap(namesOf)].find(
    (name) => press.says(name) !== undefined,
  );
});
const take = (name: string) => press!.run(props.node, name);
if (press !== undefined) {
  provide(rowPressKey, { says: press.says, run: take, next: () => next.value });
}

/** Opens the heading of the row that the page asks to see, and puts the focus in its field. */
async function showAsked() {
  const asked = editor.asked.value;
  if (asked?.node !== props.node || editor.far) {
    return;
  }
  words.value = '';
  const holds = (heading: Heading) => namesOf(heading).includes(asked.name);
  if (holds({ label: NOT_DEFAULT, controls: parts.value.changed })) {
    firstOpen.value = true;
  } else {
    const label = parts.value.rest.find(holds)?.label;
    if (label !== undefined && !isOpen(label)) {
      open(label, true);
    }
  }
  await nextTick();
  fieldOf(root.value!, asked.name)?.focus();
  editor.asked.value = undefined;
}
onMounted(() => {
  void showAsked();
  watch([editor.asked, () => editor.far], showAsked);
});
</script>

<template>
  <div
    ref="root"
    class="nodrag flex flex-col gap-1 border-t border-default px-2 py-1.5 text-xs"
    data-node-settings
  >
    <NodeEditorSearch
      v-if="settings.search"
      v-model="words"
      :search="settings.search"
      :count="countOf(found)"
      :of="countOf(headings)"
      :next="next"
      @take="take"
    />
    <NodeEditorHeading
      v-if="parts.changed.length > 0"
      v-model:open="firstOpen"
      :label="NOT_DEFAULT"
      :settings="settings"
      :names="namesOf({ controls: parts.changed })"
    >
      <NodeEditorRoom
        :away="away"
        :label="NOT_DEFAULT"
        :settings="settings"
        :controls="parts.changed"
        :columns="columns"
        :locked="props.locked"
        :width="props.width"
        @change="change"
      />
    </NodeEditorHeading>
    <div class="grid items-start gap-x-6" :class="{ 'grid-cols-2': columns > 1 }">
      <div v-for="(column, at) in rest" :key="at" class="min-w-0">
        <template v-for="heading in column" :key="heading.label">
          <NodeEditorHeading
            v-if="heading.label !== undefined"
            :open="isOpen(heading.label)"
            :label="heading.label"
            :settings="settings"
            :names="namesOf(heading)"
            @update:open="open(heading.label, $event)"
          >
            <NodeEditorRoom
              :away="away"
              :label="heading.label"
              :settings="settings"
              :controls="heading.controls"
              :columns="1"
              :locked="props.locked"
              :width="props.width"
              @change="change"
            />
          </NodeEditorHeading>
          <NodeEditorRoom
            v-else
            :away="away"
            :settings="settings"
            :controls="heading.controls"
            :columns="1"
            :locked="props.locked"
            :width="props.width"
            @change="change"
          />
        </template>
      </div>
    </div>
  </div>
</template>
