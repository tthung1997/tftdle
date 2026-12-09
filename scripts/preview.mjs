import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../docs', import.meta.url));
const port = Number(process.argv[2] ?? 4173);
const base = '/tftdle/';
const mime = {
  '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
};

createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const relative = decodeURIComponent(pathname.startsWith(base) ? pathname.slice(base.length) : pathname.slice(1));
    const file = resolve(root, relative || 'index.html');
    const contentType = mime[extname(file)];
    if (!file.startsWith(`${root}${sep}`) || !contentType) {
      res.writeHead(404).end('Not found');
      return;
    }
    const content = await readFile(file);
    res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' }).end(content);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR' || error instanceof URIError) res.writeHead(404).end('Not found');
    else {
      console.error(error);
      res.writeHead(500).end('Preview request failed');
    }
  }
}).listen(port, '127.0.0.1', () => console.log(`tftdle preview: http://127.0.0.1:${port}${base}`));
