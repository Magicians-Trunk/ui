import type { JsonFormsChangeEvent } from '@jsonforms/vue';
import { textLengthKeyword } from './text-length.ts';

const words: Partial<Record<string, (limit: number) => string>> = {
  maxLength: (limit) => `Up to ${limit} characters`,
  minLength: (limit) => `At least ${limit} characters`,
};

/**
 * Why the person can't send a form, in the person's words: the first error that has them. Errors without
 * words of their own give none, for the form's owner to say it its own way.
 */
export function sendReason(errors: JsonFormsChangeEvent['errors']): string | undefined {
  for (const error of errors ?? []) {
    // A text length's own error already says it in the person's words.
    if (error.keyword === textLengthKeyword && error.message) {
      return error.message;
    }
    const said = words[error.keyword]?.(Number(error.params.limit));
    if (said) {
      return said;
    }
  }
  return undefined;
}
