// The rows of a table as markup. Names are text, never markup.
import { escape, ordinal, seconds } from '../text.js';

const starsOf = (count, world) => (world ? `${count}<i class="on">★</i>` : [0, 1, 2].map((i) => `<i class="${i < count ? 'on' : ''}">★</i>`).join(''));

// `watch` rows have a button that plays their recording.
export function rowsMarkup(rows, { me, world }) {
  return rows
    .map(({ place, name, stars, time, house }, i) => {
      const mine = name === me;
      const tag = mine ? '<em>you</em>' : house ? '<em>house</em>' : '';
      const watch = world ? '' : `<button type="button" class="watch" data-row="${i}" aria-label="Watch the run of ${escape(name)}">▶</button>`;
      return `<li class="row${mine ? ' you' : ''}${house ? ' house' : ''}"><b class="rank p${place}">${place}</b><span class="who"><bdi>${escape(name)}</bdi>${tag}</span><span class="stars" aria-label="${stars} stars">${starsOf(stars, world)}</span><span class="time">${seconds(time)}</span>${watch}</li>`;
    })
    .join('');
}

// The player's own place, when it is below the rows shown.
export function standing(you, rows) {
  if (!you || you.place <= rows.length) return '';
  return `You are ${ordinal(you.place)}: ${you.stars} ★ in ${seconds(you.time)}`;
}
