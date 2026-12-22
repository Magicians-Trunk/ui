/** What went wrong, in the error's own message, or the thing thrown where it is no error. */
export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
