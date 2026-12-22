// Keys and on-screen buttons, reduced to the controls a world step takes.
const HELD_KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'gather', KeyW: 'gather', KeyG: 'gather',
  ArrowDown: 'split', KeyS: 'split', Space: 'split',
};
const ACTION_KEYS = { KeyR: 'restart', KeyP: 'demo', KeyM: 'map', Escape: 'pause', Enter: 'next', KeyN: 'next' };

// `buttons` maps 'left', 'right', 'split' and 'gather' to elements. `actions` has
// play (a game control was touched), restart, demo, map, pause and next, and may
// have `away`: true while the keys belong to something else (the map), and
// `paused`: true while the world stands still.
export function createInput(target, buttons, actions) {
  const held = { left: new Set(), right: new Set(), split: new Set(), gather: new Set() };
  // A tap on split counts even if it is over before the next step.
  let splitTapped = false;

  const press = (control, source) => {
    held[control].add(source);
    if (actions.paused?.()) return;
    splitTapped ||= control === 'split';
    actions.play();
  };
  const release = (source) => Object.values(held).forEach((sources) => sources.delete(source));

  target.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || actions.away?.()) return;
    // A button reached by Tab keeps Enter and Space for itself.
    if (event.target?.tagName === 'BUTTON' && ['Enter', 'Space'].includes(event.code)) return;
    const control = HELD_KEYS[event.code];
    const action = ACTION_KEYS[event.code];
    if (!control && !action) return;
    event.preventDefault();
    if (event.repeat) return;
    if (control) press(control, event.code);
    else actions[action]();
  });
  target.addEventListener('keyup', (event) => release(event.code));
  target.addEventListener('blur', () => Object.values(held).forEach((sources) => sources.clear()));

  for (const [control, button] of Object.entries(buttons)) {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      // The finger may slide off the button; keep hearing from it.
      button.setPointerCapture?.(event.pointerId);
      press(control, `pointer${event.pointerId}`);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, (event) => release(`pointer${event.pointerId}`));
    }
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  return {
    // Asked once per world step.
    controls() {
      const split = splitTapped;
      splitTapped = false;
      return { left: held.left.size > 0, right: held.right.size > 0, split, gather: held.gather.size > 0 };
    },
  };
}
