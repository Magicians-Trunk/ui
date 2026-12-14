import type { EnumOption } from '@jsonforms/core';

/**
 * A value a select can show but never sends, such as a state that only a claim sets. `why` is its
 * tooltip while the select shows it.
 */
export interface ShownOnlyOption extends EnumOption {
  why?: string;
}
