// The game's server: the static files, so the browser can load the ES modules,
// and the leaderboard under /api/.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi } from './server/api.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

// The file a request asks for, or null for anything the game does not serve.
export function resolve(url) {
  const path = normalize(decodeURIComponent(new URL(url, 'http://x').pathname));
  const file = join(ROOT, path.endsWith(sep) ? `${path}index.html` : path);
  const served = ['index.html', 'styles.css'].some((name) => file === join(ROOT, name))
    || ['src', 'levels'].some((folder) => file.startsWith(join(ROOT, folder) + sep));
  return served && TYPES[extname(file)] ? file : null;
}

function handle(request, response) {
  let file = null;
  try {
    file = resolve(request.url);
    if (file) statSync(file);
  } catch {
    file = null;
  }
  if (!file) {
    response.writeHead(404).end('Not found');
    return;
  }
  response.writeHead(200, { 'content-type': TYPES[extname(file)], 'cache-control': 'no-cache' });
  createReadStream(file).pipe(response);
}

// `file` is where the tables are kept; without one they last as long as the server.
export function createGameServer({ file } = {}) {
  const api = createApi({ file });
  return createServer((request, response) => (request.url.startsWith('/api/') ? api(request, response) : handle(request, response)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8642;
  const file = process.env.BOARD_FILE || join(ROOT, 'data', 'board.json');
  createGameServer({ file }).listen(port, () => console.log(`Dollop is waiting on http://localhost:${port}`));
}
