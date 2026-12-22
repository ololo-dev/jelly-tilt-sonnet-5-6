// Stand-ins for the few Node functions the leaderboard uses, so that it can
// run in a page: levels are fetched, the tables are kept in localStorage.
const drafts = new Map();
const keyOf = (file) => `dollop-pages:${file}`;

export const readFile = async (url) => (await fetch(url.pathname.slice(1))).text();
export const dirname = (file) => file.slice(0, file.lastIndexOf('/'));
export const mkdirSync = () => {};
export const writeFileSync = (file, text) => void drafts.set(file, text);
export function renameSync(from, to) {
  try {
    localStorage.setItem(keyOf(to), drafts.get(from) ?? localStorage.getItem(keyOf(from)));
    localStorage.removeItem(keyOf(from));
  } catch {
    // Without storage the tables live as long as the page.
  }
  drafts.delete(from);
}
export function readFileSync(file) {
  const text = localStorage.getItem(keyOf(file));
  if (text === null) throw Object.assign(new Error(`No such file: ${file}`), { code: 'ENOENT' });
  return text;
}
