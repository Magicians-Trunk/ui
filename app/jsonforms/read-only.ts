import type { ControlElement, JsonSchema } from '@jsonforms/core';
import { computed } from 'vue';
import type { Ref } from 'vue';

/** What a control knows about its field, as JSON Forms' control state gives it. */
export interface FieldState {
  schema: JsonSchema;
  uischema: ControlElement;
  data?: unknown;
}

/** Whether a field's schema says `readOnly`: a reference to show, not a choice. */
const schemaReadOnly = (schema: JsonSchema) => 'readOnly' in schema && schema.readOnly === true;

/**
 * Whether a control is a fact, not a field, as a labelled line. Its schema says `readOnly`, or its
 * `fixedWhenGiven` option holds and it had a value as the form opened, such as one that a link
 * filled in. The person types in a fixed field that opened empty. A form that is disabled while
 * it sends is not read-only: its fields stay fields, disabled.
 */
export function useFact(control: Readonly<Ref<FieldState>>) {
  const { uischema, data } = control.value;
  const fixed = uischema.options?.fixedWhenGiven === true && data !== undefined && data !== '';
  return computed(() => fixed || schemaReadOnly(control.value.schema));
}

/** What a fact shows for a secret value: that it is set, never what it is. */
export const MASK = '••••••••';
