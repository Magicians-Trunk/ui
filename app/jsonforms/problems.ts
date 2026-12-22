import type { InjectionKey } from 'vue';

/** The keyword of an error that a control finds itself, where the schema has no rule for it. */
export const problemKeyword = 'x-trunk-problem';

/**
 * What controls found wrong that the schema cannot see, in the person's words, by each control's
 * path. MagiciansJsonForms provides it, and gives each one as an error of the form.
 */
export const problemsKey: InjectionKey<Map<string, string>> = Symbol('magicians-form-problems');
