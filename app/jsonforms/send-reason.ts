import type { JsonFormsChangeEvent } from '@jsonforms/vue';
import { problemKeyword } from './problems.ts';
import { textLengthKeyword } from './text-length.ts';

const words: Partial<Record<string, (limit: number) => string>> = {
  maxLength: (limit) => `Up to ${limit} characters`,
  minLength: (limit) => `At least ${limit} characters`,
};

/** The keywords whose errors come with words of their own. */
const ownWords = new Set([problemKeyword, textLengthKeyword]);

/**
 * Why the person can't send a form, in the person's words: the first error that has them. Errors without
 * words of their own give none, for the form's owner to say it its own way.
 */
export function sendReason(errors: JsonFormsChangeEvent['errors']): string | undefined {
  for (const error of errors ?? []) {
    // The message of each of these errors is already in the person's words.
    if (ownWords.has(error.keyword) && error.message) {
      return error.message;
    }
    const said = words[error.keyword]?.(Number(error.params.limit));
    if (said) {
      return said;
    }
  }
  return undefined;
}
