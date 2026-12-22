// Keeps the record of finished levels between visits, the player's name on the
// tables and the choices of less motion, music and sounds. A browser that will
// not store anything just starts afresh each time.
const KEY = 'dollop.world';
const NAME = 'dollop.name';
const DECLINED = 'dollop.declined';
const CALM = 'dollop.calm';
const AUDIO = { music: 'dollop.music', sound: 'dollop.sound' };

const sound = ([, entry]) => Number.isFinite(entry?.best) && typeof entry.stars === 'object' && entry.stars !== null;

export function createStorage(storage) {
  const attempt = (act, otherwise) => {
    try {
      return act(storage());
    } catch {
      return otherwise;
    }
  };
  // Also held here, for a browser that stores nothing.
  let name = attempt((store) => store.getItem(NAME), null);
  let declined = attempt((store) => store.getItem(DECLINED), null) !== null;
  let calm = attempt((store) => store.getItem(CALM), null);
  const muted = Object.fromEntries(Object.entries(AUDIO).map(([kind, key]) => [kind, attempt((store) => store.getItem(key), null) === 'off']));
  return {
    // Music and sounds are on until turned off.
    audio: {
      on: (kind) => !muted[kind],
      set(kind, on) {
        muted[kind] = !on;
        attempt((store) => store.setItem(AUDIO[kind], on ? 'on' : 'off'));
      },
    },
    // True or false if the player has chosen less motion or not, else null.
    calm: () => (calm === null ? null : calm === 'yes'),
    setCalm(on) {
      calm = on ? 'yes' : 'no';
      attempt((store) => store.setItem(CALM, calm));
    },
    name: () => name,
    setName(chosen) {
      name = chosen;
      attempt((store) => store.setItem(NAME, chosen));
    },
    // The player would rather not be asked again.
    declined: () => declined,
    decline() {
      declined = true;
      attempt((store) => store.setItem(DECLINED, 'yes'));
    },
    // Anything that is not a record is left out.
    load: () => attempt((store) => Object.fromEntries(Object.entries(JSON.parse(store.getItem(KEY)) ?? {}).filter(sound)), {}),
    save: (kept) => attempt((store) => store.setItem(KEY, JSON.stringify(kept))),
    clear: () => attempt((store) => store.removeItem(KEY)),
  };
}
