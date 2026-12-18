import type { InjectionKey } from 'vue';

/** Counts how long a text is, as the SERVICE that takes it counts. */
export type TextCount = (text: string) => number;

/**
 * The counts that an app gives its forms, by name. A field's `x-trunk-length` keyword names one,
 * so the form counts the field as its SERVICE does. A SERVICE's app provides them once, with
 * `vueApp.provide` in a plugin.
 */
export const textCountsKey: InjectionKey<Record<string, TextCount>> =
  Symbol('magicians-text-counts');
