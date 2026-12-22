// The map screen: the drawn world, and over it a button for every level.
import { STARS, countStars } from '../../core/progress.js';
import { escape, seconds } from '../text.js';
import { layout } from './layout.js';
import { drawLife, inhabit } from './life.js';
import { drawTerrain } from './terrain.js';

const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor"/></svg>';
const DOLLOP = '<svg class="dollop" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 9c10 0 16 8 16 17s-7 11-16 11S4 35 4 26 10 9 20 9z" fill="#e6436e" stroke="#2a2233" stroke-width="2.4"/><path d="M20 9c0-4 2-6 5-7m-5 7c-1-3-3-4-6-4" fill="none" stroke="#4f7a35" stroke-width="2.4" stroke-linecap="round"/><circle cx="14" cy="23" r="2.6" fill="#2a2233"/><circle cx="26" cy="23" r="2.6" fill="#2a2233"/><path d="M16 29q4 3 8 0" fill="none" stroke="#2a2233" stroke-width="2" stroke-linecap="round"/></svg>';

// The button of one level. `state` is 'done', 'open' or 'closed'.
export function placeMarkup({ number, name, state, entry, here, x, y }) {
  const earned = countStars(entry?.stars);
  const stars = STARS.map((star) => `<i class="${entry?.stars[star] ? 'on' : ''}">★</i>`).join('');
  const best = entry ? seconds(entry.best) : state === 'open' ? 'Play' : 'Locked';
  const told = state === 'closed' ? 'locked' : entry ? `${earned} of 3 stars, best ${entry.best.toFixed(2)} seconds` : 'open, not yet finished';
  return `<li style="left:${Math.round(x)}px;top:${Math.round(y)}px">${here ? DOLLOP : ''}<button type="button" class="place ${state}${here ? ' here' : ''}" data-level="${number}"${state === 'closed' ? ' disabled' : ''} aria-label="Level ${number}, ${escape(name)}: ${told}${here ? ', you are here' : ''}"><span class="medal">${state === 'closed' ? LOCK : number}</span><span class="plate"><b>${escape(name)}</b><span class="stars">${stars}</span><small>${best}</small></span></button></li>`;
}

export const stateOf = (session, i) => (session.kept[session.levels[i].id] ? 'done' : session.isOpen(i) ? 'open' : 'closed');

export const totalStars = (session) => session.levels.reduce((sum, level) => sum + countStars(session.kept[level.id]?.stars), 0);

// `page` is the document; `actions` has start(index) and forget().
export function createMap(page, actions) {
  const el = (id) => page.getElementById(id);
  const scroll = el('scroll');
  const list = el('places');
  const confirm = el('confirm');
  let life = []; // the plants and creatures of the map as it is shown
  let ratio = 1;

  // Sizes a canvas over the whole plan and returns its context.
  function sized(id, plan) {
    const canvas = el(id);
    canvas.width = Math.round(plan.width * ratio);
    canvas.height = Math.round(plan.height * ratio);
    return canvas.getContext('2d');
  }

  function paint(session, plan, states) {
    ratio = Math.min(page.defaultView.devicePixelRatio || 1, 2);
    el('world').style.width = `${plan.width}px`;
    el('world').style.height = `${plan.height}px`;
    const closed = states.map((state) => state === 'closed');
    const ctx = sized('terrain', plan);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawTerrain(ctx, plan, session.levels, closed);
    sized('life', plan);
    life = inhabit(session.levels, plan.places, closed, plan.width);
  }

  list.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-level]');
    if (button && !button.disabled) actions.start(Number(button.dataset.level) - 1);
  });
  // Arrows walk the path from one open place to another.
  list.addEventListener('keydown', (event) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.code];
    if (!by) return;
    event.preventDefault();
    const next = list.querySelector(`button[data-level="${Number(event.target.dataset.level) + by}"]:enabled`);
    next?.focus();
  });
  el('forget').addEventListener('click', () => {
    confirm.returnValue = '';
    confirm.showModal();
  });
  confirm.addEventListener('close', () => {
    if (confirm.returnValue === 'forget') actions.forget();
  });

  return {
    // Draws the map with the player at level `here`, and brings it into view.
    show(session, here) {
      const plan = layout(session.levels.length, scroll.clientWidth, scroll.clientHeight);
      const states = session.levels.map((level, i) => stateOf(session, i));
      paint(session, plan, states);
      list.innerHTML = session.levels
        .map((level, i) => placeMarkup({ number: i + 1, name: level.name, state: states[i], entry: session.kept[level.id], here: i === here, ...plan.places[i] }))
        .join('');
      el('total').textContent = `★ ${totalStars(session)} / ${session.levels.length * STARS.length}`;
      const spot = plan.places[here];
      scroll.scrollLeft = spot.x - scroll.clientWidth / 2;
      scroll.scrollTop = spot.y - scroll.clientHeight / 2;
      list.querySelector('button.here')?.focus({ preventScroll: true });
    },
    // A frame of the map's living things, those in view. At time 0 they stand still.
    live(time) {
      const view = { left: scroll.scrollLeft, top: scroll.scrollTop, width: scroll.clientWidth, height: scroll.clientHeight };
      drawLife(el('life').getContext('2d'), ratio, life, time, view);
    },
  };
}
