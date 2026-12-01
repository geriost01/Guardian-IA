import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, readFile } from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve('dist');
const headerRules = await readFile(path.join(root, '_headers'), 'utf8');
const sharedHeaders = {};
for (const line of headerRules.split('\n').slice(1)) {
  if (!line.startsWith('  ')) break;
  const colon = line.indexOf(':');
  if (colon > 0) sharedHeaders[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
}
if (process.env.NO_ISOLATION) {
  delete sharedHeaders['Cross-Origin-Opener-Policy'];
  delete sharedHeaders['Cross-Origin-Embedder-Policy'];
}
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.gz': 'application/gzip' };
const server = http.createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  let file = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  if (process.env.GUARDIAN_TEST_MODEL === '1' && pathname === '/test-model.gguf') file = path.resolve('.local/qwen3-06.gguf');
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) { res.writeHead(404).end('Not found'); return; }
  res.writeHead(200, { ...sharedHeaders, 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Content-Length': info.size, 'Cache-Control': 'no-cache' });
  createReadStream(file).pipe(res);
});
const port = Number(process.env.PORT || 4173);
server.listen(port, '0.0.0.0', () => console.log(`Guardián: http://localhost:${port}`));
