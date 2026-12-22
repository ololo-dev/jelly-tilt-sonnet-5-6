// Less motion: as the player chose in the game, or else as the device asks.
export function createCalm(storage, media) {
  return {
    get on() {
      return storage.calm() ?? media.matches;
    },
    toggle() {
      storage.setCalm(!this.on);
    },
  };
}
