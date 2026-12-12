import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const base = process.env.RALLYRIBBON_BASE ?? process.env.WEEKZER0_BASE ?? '/';
if (!/^\/(?:[a-z0-9-]+\/)*$/.test(base)) throw new Error('The base path must start and end with /.');

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };

createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (pathname === base.slice(0, -1) && base !== '/') {
      response.writeHead(308, { Location: base }).end();
      return;
    }
    if (!pathname.startsWith(base)) throw new Error('Outside base');
    const path = resolve(root, pathname.slice(base.length) || 'index.html');
    if (!path.startsWith(resolve(root) + sep) || !(await stat(path)).isFile()) throw new Error('Missing file');
    response.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    createReadStream(path).pipe(response);
  } catch {
    response.writeHead(404).end('Page not found');
  }
}).listen(Number(process.env.PORT ?? 4173), '127.0.0.1', function () {
  console.log('RallyRibbon at http://127.0.0.1:' + this.address().port + base);
});
