import type { NuxtHooks } from 'nuxt/schema';

/** What the layer's hook reads of the Nitro that Nuxt starts: whether it runs in dev. */
type NitroStart = {
  options: Pick<Parameters<NuxtHooks['nitro:init']>[0]['options'], 'dev'>;
};

/**
 * Has the Nitro worker of a dev server listen on a random port on localhost, not on a socket in the
 * temp folder. On macOS, nitropack 2.13.6's dev worker listens on `join(tmpdir(), 'nitro-worker-…
 * .sock')`, and a socket's path holds at most 104 characters. With TMPDIR in a worktree's
 * `.scratch/`, as AGENTS.md asks, the path is longer. `listen` then fails with an `error` event,
 * which Nitro's own fallback to a port, a catch on its promise, never sees, so the error goes
 * uncaught and every page answers 503. The worker reads `NITRO_NO_UNIX_SOCKET` from the
 * `process.env` it starts with, so this sets it as Nitro starts in dev. A build or a test leaves it
 * unset. It can go once Nitro catches that `error` itself.
 */
export function devWorkerOnPort(nitro: NitroStart): void {
  if (nitro.options.dev) {
    process.env.NITRO_NO_UNIX_SOCKET = '1';
  }
}
