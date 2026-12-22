// GitHub Pages serves files only, so there the game's own leaderboard server
// answers inside the page: same rules, same replay of every run, but the
// tables are kept in this browser and not shared.
import { createApi } from '../server/api.js';

const network = window.fetch.bind(window);
let api;

window.fetch = async (url, options = {}) => {
  if (typeof url !== 'string' || !url.startsWith('api/')) return network(url, options);
  api ??= createApi({ file: '/data/board.json' });
  const answer = { status: 200, headers: {}, body: '' };
  const request = {
    method: options.method ?? 'GET',
    url: `/${url}`,
    async *[Symbol.asyncIterator]() {
      if (options.body) yield new TextEncoder().encode(options.body);
    },
  };
  const response = {
    writeHead(status, headers) {
      Object.assign(answer, { status, headers });
      return response;
    },
    end: (body) => void (answer.body = body),
  };
  await api(request, response);
  return new Response(answer.body, answer);
};
