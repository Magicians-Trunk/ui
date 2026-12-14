// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { devWorkerOnPort } from '../nitro-dev-worker.ts';

afterEach(() => vi.unstubAllEnvs());

describe("the layer's dev server", () => {
  it("has Nitro's worker listen on a port on localhost when Nitro starts in dev", () => {
    vi.stubEnv('NITRO_NO_UNIX_SOCKET', undefined);
    devWorkerOnPort({ options: { dev: true } });
    expect(process.env.NITRO_NO_UNIX_SOCKET).toBe('1');
  });

  it("leaves Nitro's worker as it is for a build", () => {
    vi.stubEnv('NITRO_NO_UNIX_SOCKET', undefined);
    devWorkerOnPort({ options: { dev: false } });
    expect(process.env.NITRO_NO_UNIX_SOCKET).toBeUndefined();
  });
});
