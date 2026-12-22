// Talking to the leaderboard. Every call answers null if it is out of reach.
export function createClient(fetch, patience = 8000) {
  async function ask(url, options = {}) {
    try {
      const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(patience), ...options });
      const body = await response.json();
      if (response.ok) return body;
      // The server heard, and said no.
      return response.status === 422 ? { refused: body.error } : null;
    } catch {
      return null;
    }
  }
  const query = (level, name) => new URLSearchParams({ level, name: name ?? '' });
  return {
    tables: (level, name) => ask(`api/tables?${query(level, name)}`),
    run: (level, name) => ask(`api/run?${query(level, name)}`),
    submit: (run) => ask('api/runs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(run) }),
  };
}
