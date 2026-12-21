<script setup lang="ts">
import CharacterCount from './CharacterCount.vue';
import ControlField from './ControlField.vue';
import FactLine from './FactLine.vue';
import { useLockedReason } from './locked.ts';
import { MASK, useFact } from './read-only.ts';
import { useRowDraft } from './row-draft.ts';
import { rowKey } from './row.ts';
import type { ControlElement } from '@jsonforms/core';
import { rendererProps, useJsonFormsControl } from '@jsonforms/vue';
import { slug, useRootData } from './folder-browser.ts';
import { textLengthOf } from './text-length.ts';
import { textCountsKey } from './text-counts.ts';
import { UTextarea, UInput } from '#components';
import { computed, inject, ref, watch } from 'vue';

/** The characters between a count and its limit: ` / `. */
const separatorCharacters = 3;
/** The width of one character of a count, in rem. */
const characterRem = 0.5;

/**
 * A text field. `options.placeholder` shows an example. `options.slugFrom` names a field that
 * this one follows as a short name (`My Home` → `my-home`) until the person types in it.
 * `options.format: password` masks what the person types. A `maxLength`, or an `x-trunk-length`,
 * shows how much of it the text uses. A `maxLength` counts code points, as JSON Schema does. An
 * `x-trunk-length` counts with the app's own count, as its SERVICE does, when the app has it. A
 * read-only field is a fact, as a labelled line, and a masked one says only that it is set (see:
 * useFact). In a form drawn as rows, the field tells of its text once the person presses Enter or
 * leaves it, and Escape takes back what they typed (see: useRowDraft). It has its row's tooltip, and while the person
 * can't change it, it stays in the tab order, read only, with why in that tooltip.
 */
const props = defineProps(rendererProps<ControlElement>());
const { control, handleChange } = useJsonFormsControl(props);
const multi = computed(() => control.value.uischema.options?.multi === true);
const masked = computed(() => control.value.uischema.options?.format === 'password');
const counts = inject(textCountsKey, {});
/**
 * The field's limit and the count it checks, with room for its longest count, "max / max".
 */
const limit = computed(() => {
  const length = textLengthOf(control.value.schema);
  const count = length ? counts[length.count] : (text: string) => [...text].length;
  const max: unknown = length ? length.max : control.value.schema.maxLength;
  return typeof max === 'number' && count
    ? { max, count, width: `${(String(max).length * 2 + separatorCharacters) * characterRem}rem` }
    : undefined;
});
const readOnly = useFact(control);
/** What the fact shows: a masked value says only that it is set. */
const fact = computed(() =>
  masked.value && typeof control.value.data === 'string' && control.value.data !== ''
    ? MASK
    : control.value.data,
);
const placeholder = computed(() => {
  const value: unknown = control.value.uischema.options?.placeholder;
  return typeof value === 'string' ? value : undefined;
});

const row = inject(rowKey, undefined);
const locked = useLockedReason(() => control.value.enabled);
/** An emptied field is unset, so a required one reports as missing. In a row, it is empty. */
function update(value: string) {
  handleChange(control.value.path, value === '' && row === undefined ? undefined : value);
}
const draft = useRowDraft<string>(
  {
    name: () => control.value.path,
    value: () => control.value.data ?? '',
    enabled: () => control.value.enabled,
  },
  update,
);
/** What a row gives its field, and nothing outside one. */
const inRow = computed(() =>
  row === undefined
    ? { disabled: !control.value.enabled }
    : {
        readonly: !control.value.enabled,
        size: 'xs' as const,
        title: locked.value ?? row.value.says,
        ...draft.listeners,
        'aria-disabled': control.value.enabled ? undefined : ('true' as const),
      },
);
const root = useRootData();
const follows = ref(true);
const source = computed(() => {
  const name: unknown = control.value.uischema.options?.slugFrom;
  const value = typeof name === 'string' ? root.value[name] : undefined;
  return typeof value === 'string' ? value : undefined;
});
watch(source, (text) => {
  if (follows.value && text !== undefined) {
    update(slug(text));
  }
});
/** A keystroke in the field means it no longer follows. */
function type(value: string) {
  follows.value = false;
  if (row === undefined) {
    update(value);
  } else {
    draft.typed(value);
  }
}
/** What the field shows. */
const shown = computed(() => draft.shown.value);
</script>

<template>
  <FactLine
    v-if="control.visible && readOnly"
    :id="control.id"
    :label="control.label"
    :text="fact"
    :errors="control.errors"
  />
  <ControlField
    v-else-if="control.visible"
    :id="control.id"
    :label="control.label"
    :description="control.description"
    :required="control.required"
    :errors="control.errors"
  >
    <UTextarea
      v-if="multi"
      :id="control.id"
      :model-value="shown"
      :placeholder="placeholder"
      v-bind="inRow"
      class="w-full"
      :style="limit && { paddingInlineEnd: `calc(${limit.width} + 1rem)` }"
      @update:model-value="type"
    >
      <template v-if="limit" #trailing>
        <CharacterCount :count="limit.count(shown)" :max="limit.max" :width="limit.width" />
      </template>
    </UTextarea>
    <UInput
      v-else
      :id="control.id"
      :type="masked ? 'password' : 'text'"
      :model-value="shown"
      :placeholder="placeholder"
      v-bind="inRow"
      class="w-full"
      :style="limit && { paddingInlineEnd: `calc(${limit.width} + 1rem)` }"
      @update:model-value="type"
    >
      <template v-if="limit" #trailing>
        <CharacterCount :count="limit.count(shown)" :max="limit.max" :width="limit.width" />
      </template>
    </UInput>
  </ControlField>
</template>
