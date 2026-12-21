<script setup lang="ts">
import type { ControlElement, JsonSchema } from '@jsonforms/core';
import { DispatchRenderer, rendererProps, useJsonFormsControl } from '@jsonforms/vue';
import { computed, inject, provide } from 'vue';
import { lockedReasonKey } from './locked.ts';
import { MASK, useFact } from './read-only.ts';
import { nameOf, rowKey, rowLooksKey, useKept, worstOf } from './row.ts';
import type { Mark } from './row.ts';

/**
 * A field of a form drawn as rows, in whichever control renders it. The row's tooltip names the
 * field, gives its value, and says what the field's `description` does, and then why it carries a
 * mark. Each choice of a list that carries a mark says so after its name. A row that the person
 * can't change stays, disabled, with why in its tooltip. The tooltip of a masked value says only
 * that it is set.
 */
const props = defineProps(rendererProps<ControlElement>());
const { control } = useJsonFormsControl(props);
const lookOf = inject(rowLooksKey)!;
const name = nameOf(props.uischema);
const look = useKept(() => lookOf(name, control.value.data));
const readOnly = useFact(control);
const { row: _row, ...options } = props.uischema.options!;
/** The field itself, in the control that renders it outside a row. */
const field: ControlElement = { ...props.uischema, options };

interface Choice {
  const: unknown;
  title: string;
}
/** The field's choices, where it is a list of them. */
const choices = useKept((): Choice[] | undefined => {
  const { oneOf, enum: values } = control.value.schema;
  return (
    oneOf?.map((entry) => ({ ...entry, const: entry.const, title: entry.title! })) ??
    values?.map((value: unknown) => ({ const: value, title: String(value) }))
  );
});
const masked = options.format === 'password' || options.secret === true;
/** A value with no choice of its own, as a text. */
function textOf(data: unknown): string {
  if (typeof data === 'boolean') {
    const [on, off] = readOnly.value ? ['Yes', 'No'] : ['On', 'Off'];
    return data ? on : off;
  }
  if (Array.isArray(data)) {
    return data.map(textOf).join(', ');
  }
  return typeof data === 'object' ? JSON.stringify(data) : String(data);
}
/** The field's value, as the row's tooltip gives it. */
const value = computed(() => {
  const { data }: { data?: unknown } = control.value;
  const chosen = choices.value?.find((choice) => choice.const === data);
  if (chosen !== undefined) {
    return chosen.title;
  }
  if (data === undefined || data === null || data === '') {
    return 'empty';
  }
  return masked ? MASK : textOf(data);
});

/** The marks of a choice. */
const marksOf = (choice: Choice) =>
  look.value.choices.find(([of]) => of === choice.const)?.[1] ?? [];
/** A line for each mark, after the name of what carries it. */
const lineOf = (of: string, marks: readonly Mark[]) =>
  marks.map(({ label, reason }) => `${of}: ${label}. ${reason}`);
const says = computed(() =>
  [
    `${control.value.label}: ${value.value}`,
    control.value.description,
    ...lineOf(control.value.label, look.value.marks),
    ...(choices.value ?? [])
      .filter((choice) => choice.const !== control.value.data)
      .flatMap((choice) => lineOf(choice.title, marksOf(choice))),
  ]
    .filter((line) => line !== undefined)
    .join('\n'),
);
provide(
  rowKey,
  useKept(() => ({
    label: control.value.label,
    says: look.value.unavailable ?? says.value,
    mark: worstOf(look.value.marks),
    fact: readOnly.value ? value.value : undefined,
  })),
);
provide(
  lockedReasonKey,
  computed(() => look.value.unavailable),
);

/** The field's schema, with what the row says as its description, and a word on a marked choice. */
const own = useKept((): JsonSchema => {
  const shown: JsonSchema = { ...control.value.schema, description: says.value };
  if (choices.value !== undefined) {
    delete shown.enum;
    shown.oneOf = choices.value.map((choice) => {
      const mark = worstOf(marksOf(choice));
      return mark ? { ...choice, title: `${choice.title} (${mark.label})` } : choice;
    });
  }
  return shown;
});
/** The form's schema with this one row, since JSON Forms compares it whole at each change. */
const schema = computed((): JsonSchema =>
  Object.assign({}, props.schema, { properties: { [name]: own.value } }),
);
</script>

<template>
  <DispatchRenderer
    :schema="schema"
    :uischema="field"
    :path="path"
    :enabled="control.enabled && look.unavailable === undefined"
    :renderers="renderers"
    :cells="cells"
  />
</template>
