// The leaderboard dialog: the table of a level or of the world.
import { rowsMarkup, standing } from './view.js';

const EVERY = 4000; // ms between looks while it is open

// `levels` are the levels; `me()` the name on this device; `rename()` asks for
// another; `watch(index, run)` plays a run in its level.
export function createPanel(page, { client, levels, me, rename, watch, repeat = setInterval, stop = clearInterval }) {
  const el = (id) => page.getElementById(id);
  const dialog = el('board');
  let level = 0;
  let world = false;
  let tables; // undefined: not yet heard; null: out of reach
  let turn = 0;
  let timer;

  const shown = () => tables?.[world ? 'world' : 'level'];

  function status() {
    if (tables === undefined) return 'Opening the tables…';
    if (tables === null) return 'The tables are out of reach. You can go on playing; your stars are kept here.';
    return shown().rows.length ? '' : 'Nobody is here yet.';
  }

  // Only what changed is touched, so that a button keeps the focus.
  function set(id, key, value) {
    const node = el(id);
    if (node[key] !== value) node[key] = value;
  }

  function paint() {
    el('tab-level').setAttribute('aria-selected', String(!world));
    el('tab-world').setAttribute('aria-selected', String(world));
    set('board-pick', 'hidden', world);
    set('board-level', 'textContent', `${level + 1} · ${levels[level].name}`);
    set('board-status', 'textContent', status());
    const table = shown();
    set('board-rows', 'innerHTML', table ? rowsMarkup(table.rows, { me: me(), world }) : '');
    set('board-you', 'textContent', table ? standing(table.you, table.rows) : '');
    set('board-name', 'textContent', me() ? `Your name: ${me()} ✎` : 'Choose your name ✎');
  }

  async function load() {
    const mine = ++turn;
    const got = await client.tables(level + 1, me());
    if (mine !== turn) return;
    tables = got;
    paint();
  }

  // Shows other tables: the old ones are not left standing while they come.
  function turnTo(nextLevel, nextWorld) {
    level = (nextLevel + levels.length) % levels.length;
    world = nextWorld;
    tables = undefined;
    paint();
    return load();
  }

  async function pick(row) {
    const { name } = shown().rows[row];
    const run = await client.run(level + 1, name);
    if (!run) {
      tables = null;
      paint();
      return;
    }
    dialog.close();
    watch(level, run);
  }

  el('board-rows').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-row]');
    if (button) pick(Number(button.dataset.row));
  });
  el('tab-level').addEventListener('click', () => turnTo(level, false));
  el('tab-world').addEventListener('click', () => turnTo(level, true));
  el('board-prev').addEventListener('click', () => turnTo(level - 1, false));
  el('board-next').addEventListener('click', () => turnTo(level + 1, false));
  el('board-close').addEventListener('click', () => dialog.close());
  el('board-name').addEventListener('click', async () => {
    await rename();
    load();
  });
  dialog.addEventListener('close', () => stop(timer));

  return {
    open(index) {
      if (dialog.open) return undefined;
      dialog.showModal();
      stop(timer);
      timer = repeat(load, EVERY);
      return turnTo(index, false);
    },
  };
}
