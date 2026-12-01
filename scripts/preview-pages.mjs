import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, sep, extname, join } from 'node:path';

const root = resolve('dist-pages');
const prefix = '/the-vegas-files/';
const port = Number(process.argv[2] || 5380);
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
};

createServer(async (req, res) => {
  try {
    const { pathname, search } = new URL(req.url, 'http://127.0.0.1');
    const name = decodeURIComponent(pathname);
    if (!name.startsWith(prefix)) {
      res.writeHead(404).end();
      return;
    }
    let file = resolve(root, name.slice(prefix.length));
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(404).end();
      return;
    }
    if ((await stat(file)).isDirectory()) {
      if (!pathname.endsWith('/')) {
        res.writeHead(301, { Location: pathname + '/' + search }).end();
        return;
      }
      file = join(file, 'index.html');
    }
    const body = await readFile(file);
    res
      .writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' })
      .end(body);
  } catch {
    res
      .writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
      .end(await readFile(join(root, '404.html')));
  }
}).listen(port, '127.0.0.1', () => console.log('Demo local en http://127.0.0.1:' + port + prefix));
