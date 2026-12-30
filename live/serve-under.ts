import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { extname, join } from 'node:path';

/** What each kind of file in the build is, as a static host says it. */
const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

/** The file that a path of the host names in `folder`, or nothing outside `base`. */
async function fileAt(folder: string, base: string, path: string) {
  if (!path.startsWith(base)) {
    return undefined;
  }
  const file = path.slice(base.length) || 'index.html';
  const body = await readFile(join(folder, file)).catch(() => undefined);
  return body && { body, type: TYPES[extname(file)] ?? 'application/octet-stream' };
}

/** Serves `folder` on localhost under the path `base` alone, as a site serves one of its parts. */
export async function serveUnder(folder: string, base: string) {
  const server: Server = createServer((request, response) => {
    void fileAt(folder, base, new URL(request.url!, 'http://localhost').pathname).then((found) => {
      response.writeHead(found ? 200 : 404, found && { 'content-type': found.type });
      response.end(found?.body);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The server took no port');
  }
  return {
    url: `http://127.0.0.1:${address.port}${base}`,
    close: () => {
      const closed = new Promise((resolve) => server.close(resolve));
      // A browser keeps its connections open, and the server waits for them.
      server.closeAllConnections();
      return closed;
    },
  };
}
