<script setup lang="ts">
/**
 * A select with some choices that the person cannot choose now, each with the reason why. Where
 * no choice can be unavailable, use a native `<select>`. This one is only for choices that can be
 * unavailable with a reason.
 *
 * An unavailable row is not disabled to the list, so the arrow keys and a screen reader still
 * reach it. It is `aria-disabled` and looks dimmed, highlighted or not. It shows only its label.
 * Its reason is its accessible description, never a line drawn under it, and the rows of the open
 * list have no tooltips. The select's own tooltip says the reasons instead, after the `title` it
 * gets. A choice of an unavailable row does nothing: the list stays open and the value as it was.
 * A row that the person can choose may have a note instead, which it shows and which describes it,
 * undimmed.
 * A dimmed row, which follows from elsewhere, is grey italic in the list and as the value shown.
 * A row with a swatch has a dot of its colour (MagiciansSwatch) before its label, and so does the
 * value when the person chooses it. While any row has a swatch, the value keeps room for a dot
 * before it, so its text stays in one place as the person changes it.
 * Every attribute it gets goes to Nuxt UI's select.
 */
import { computed, useAttrs, useId, useTemplateRef, watchPostEffect } from 'vue';
import type { MagiciansSelectItem } from './select.ts';
import MagiciansSwatch from '../swatch/MagiciansSwatch.vue';
import { USelect } from '#components';

defineOptions({ inheritAttrs: false });
const props = defineProps<{ items: MagiciansSelectItem[] }>();
const model = defineModel<string>();
const attrs = useAttrs();

/** The select's own tooltip: what it gets, then why each unavailable choice is. */
const title = computed(() => {
  const given = typeof attrs.title === 'string' ? [attrs.title] : [];
  const reasons = props.items.flatMap(({ label, unavailable }) =>
    unavailable === undefined ? [] : [`${label}: ${unavailable}`],
  );
  const lines = [...given, ...reasons];
  return lines.length === 0 ? undefined : lines.join('\n');
});

/** Dimmed, and still dimmed when highlighted, over Nuxt UI's highlighted text. */
const UNAVAILABLE = {
  ui: { item: 'cursor-not-allowed text-dimmed data-highlighted:text-dimmed!' },
  onSelect: (event: Event) => event.preventDefault(),
};

/** Grey italic, as Scrivener shows a value that follows from elsewhere. */
const DIMMED = 'italic text-muted';

const shown = computed(() =>
  props.items.map(({ label, value, unavailable, note, dimmed, swatch }) => {
    const shownAs = { label, value, swatch };
    if (unavailable !== undefined) {
      return { ...shownAs, ...UNAVAILABLE };
    }
    const look = dimmed === true ? { ui: { item: DIMMED } } : {};
    return note === undefined
      ? { ...shownAs, ...look }
      : { ...shownAs, description: note, ...look };
  }),
);

/**
 * Whether any row has a swatch, for the list's rows to show it before their labels, and for the
 * value to keep room for one. Nuxt UI reads which slots it has only as it mounts, so the select
 * mounts again when this changes.
 */
const swatched = computed(() => props.items.some(({ swatch }) => swatch !== undefined));
const chosen = computed(() => props.items.find(({ value }) => value === model.value));

/** The open list is as wide as its longest row, where the select is narrower. */
const LIST =
  'w-auto min-w-(--reka-select-trigger-width) max-w-(--reka-select-content-available-width)';

/** The width of the list, and the value shown dimmed, when the row chosen is. */
const look = computed(() => ({
  content: LIST,
  ...(chosen.value?.dimmed === true ? { value: DIMMED } : {}),
}));

/**
 * Nuxt UI's rows take only the look and handlers they get. So while the list is open, each
 * unavailable row gets its mark, with its reason as its description and no tooltip. Each row with
 * a note has the note as its description. A row that stays as the items change loses what it no
 * longer has.
 */
const select = useTemplateRef('select');
const id = useId();
watchPostEffect(() => {
  const rows = select.value?.viewportRef?.querySelectorAll('[role=option]') ?? [];
  for (const [at, row] of [...rows].entries()) {
    const { unavailable, note } = props.items[at]!;
    if (unavailable === undefined) {
      for (const name of ['aria-disabled', 'aria-description']) {
        row.removeAttribute(name);
      }
    } else {
      row.setAttribute('aria-disabled', 'true');
      row.setAttribute('aria-description', unavailable);
    }
    if (unavailable !== undefined || note === undefined) {
      row.removeAttribute('aria-describedby');
      continue;
    }
    const said = row.querySelector('[data-slot=itemDescription]')!;
    said.id = `${id}-note-${at}`;
    row.setAttribute('aria-describedby', said.id);
  }
});
</script>

<template>
  <USelect
    :key="swatched ? 'swatched' : 'plain'"
    ref="select"
    v-bind="attrs"
    v-model="model"
    :items="shown"
    :title="title"
    :ui="look"
  >
    <template v-if="swatched" #leading>
      <MagiciansSwatch v-if="chosen?.swatch" :colour="chosen.swatch" />
    </template>
    <template v-if="swatched" #item-leading="{ item }">
      <MagiciansSwatch v-if="item.swatch" :colour="item.swatch" />
    </template>
  </USelect>
</template>
