import type { ComputedRef, InjectionKey } from 'vue';

/**
 * Runs the read-only query that a field's `askWhen` option names, with the fields it reads. The
 * page that renders the wizard provides it, and calls its own SERVICE. It answers with the
 * query's body.
 */
export type WizardQuery = (operation: string, input: Record<string, unknown>) => Promise<unknown>;

/** The key by which a page provides its {@link WizardQuery} to the wizard's fields. */
export const wizardQueryKey: InjectionKey<WizardQuery> = Symbol('magicians-wizard-query');

/** The query runner of a page that gives none: it says it cannot ask. */
export const noWizardQuery: WizardQuery = () =>
  Promise.reject(new Error('This page cannot ask whether this field is needed'));

/** The checks that run in one form, by field path, each with what it says while it runs. */
export const checksKey: InjectionKey<Map<string, string>> = Symbol('magicians-ask-checks');

/** Why the form asks for a field, which its label shows as its explanation. */
export const askReasonKey: InjectionKey<ComputedRef<string | undefined>> =
  Symbol('magicians-ask-reason');
