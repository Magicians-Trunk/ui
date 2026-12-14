import type { JsonSchema } from '@jsonforms/core';
import type { InjectionKey, Ref } from 'vue';

const scalars = new Set<unknown>(['string', 'number', 'integer', 'boolean']);
const isNull = (schema: JsonSchema) => schema.type === 'null';

/**
 * A nullable scalar's schema without its `null`: the other schema of an `anyOf` (as zod's
 * `.nullable()` writes it), or the schema with its `type: [scalar, 'null']` narrowed to the
 * scalar. Any other schema comes back as it is.
 */
export function withoutNull(schema: JsonSchema): JsonSchema {
  const { anyOf, type } = schema;
  if (anyOf?.length === 2 && anyOf.some(isNull)) {
    const value = anyOf.find((option) => !isNull(option));
    return value !== undefined && scalars.has(value.type) ? value : schema;
  }
  if (Array.isArray(type) && type.length === 2 && type.includes('null')) {
    const scalar = type.find((name) => name !== 'null');
    // Its title and description stay with the field, not with its control.
    const { title: _title, description: _description, ...value } = schema;
    return scalars.has(scalar) ? { ...value, type: scalar } : schema;
  }
  return schema;
}

/**
 * What a nullable field's value control hands up to the field around it, which shows them under
 * its own label: the value's description and its errors, which only the value's schema gets.
 */
export interface ValueField {
  description?: string;
  errors: string;
}

/** The key by which a nullable field takes its {@link ValueField} from its value control. */
export const valueFieldKey: InjectionKey<Ref<ValueField | undefined>> =
  Symbol('magicians-value-field');
