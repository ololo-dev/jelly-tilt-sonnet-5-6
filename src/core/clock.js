// Turns real time into a whole number of fixed steps, so the game moves at the
// same speed however slowly the page draws.
export function createClock(dt, maxGap = 0.5) {
  let last = null;
  let owed = 0;
  return {
    steps(nowSeconds) {
      // A long gap (hidden tab, debugger) is not caught up.
      owed += last === null ? 0 : Math.min(Math.max(nowSeconds - last, 0), maxGap);
      last = nowSeconds;
      const count = Math.floor(owed / dt + 1e-9);
      owed -= count * dt;
      return count;
    },
    // Forgets the time of the last call, so that what passes until the next one
    // is never made up.
    rest() {
      last = null;
    },
  };
}
