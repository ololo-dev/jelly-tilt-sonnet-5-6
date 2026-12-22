// The game stands still while the player pauses it, and whenever the page is
// hidden. `changed` is told of either.
export function createPause(page, changed) {
  let paused = false;
  const pause = {
    // The player's own pause, not that of a hidden page.
    get paused() {
      return paused;
    },
    get halted() {
      return paused || page.hidden === true;
    },
    set(on) {
      if (on === paused) return;
      paused = on;
      changed();
    },
    toggle() {
      pause.set(!paused);
    },
  };
  page.addEventListener('visibilitychange', () => changed());
  return pause;
}
