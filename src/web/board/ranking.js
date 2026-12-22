// What happens to a finished run: the name is asked for, once, and the run is
// sent to the tables.
import { ordinal } from '../text.js';

const OUT_OF_REACH = 'Tables out of reach. Your stars are safe here.';

// `ask` asks for a name; `show(text, button)` puts a line on the finish card,
// with a button after it if one is named.
export function createRanking({ client, storage, ask, show, wait = setTimeout, cancel = clearTimeout }) {
  let run = null; // the finished run, until it is on the tables
  let due = null; // the timer of a question still to be asked
  let turn = 0; // answers to earlier runs are ignored

  async function send() {
    if (!run) return;
    const mine = ++turn;
    const { level, steps, moves } = run;
    show('Sending your run…');
    const got = await client.submit({ level, name: storage.name(), steps, moves });
    if (mine !== turn) return;
    if (!got) show(OUT_OF_REACH, 'Try again');
    else if (got.refused) show(got.refused, 'Change name');
    else {
      run = null;
      show(got.kept ? `You are ${ordinal(got.place)} on this level’s table!` : `Your best here stays ${ordinal(got.place)}.`);
    }
  }

  const unnamed = () => show('Your run is not on the tables.', 'Add a name');

  async function join() {
    cancel(due);
    due = null;
    const name = storage.name() ?? (await ask());
    if (name) return send();
    storage.decline();
    return unnamed();
  }

  return {
    finished(result) {
      turn++;
      cancel(due);
      due = null;
      run = null;
      if (result.watching !== null) return show('');
      if (!result.moves) return show('Demo runs are not ranked. Your turn!');
      run = result;
      if (storage.name()) return send();
      if (storage.declined()) return unnamed();
      show('');
      // Let the stars land first.
      due = wait(join, 1600);
      return undefined;
    },
    // The button on the card.
    async act(label) {
      if (label === 'Change name' && !(await ask())) return undefined;
      return storage.name() ? send() : join();
    },
    // Asked before leaving the card: true if the question had to be put first.
    hold() {
      if (due === null) return false;
      join();
      return true;
    },
  };
}
