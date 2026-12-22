// Stars, best times and which levels are open. `kept` is what survives between
// visits: {levelId: {best, stars: {finish, berries, par}}}.

export const STARS = ['finish', 'berries', 'par'];

// The stars one finished run earns.
export const starsFor = ({ par }, { time, berries, of }) => ({ finish: true, berries: berries === of, par: time <= par });

export const countStars = (stars = {}) => STARS.filter((star) => stars[star]).length;

// A new record with this run in it: the best time, and every star ever earned.
export function record(kept, id, time, stars) {
  const before = kept[id];
  return {
    ...kept,
    [id]: {
      best: Math.min(time, before?.best ?? time),
      stars: Object.fromEntries(STARS.map((star) => [star, Boolean(stars[star] || before?.stars[star])])),
    },
  };
}

// The first level is open; each other opens when the one before it is finished.
export const isOpen = (levels, kept, index) =>
  index === 0 || (index > 0 && index < levels.length && Boolean(kept[levels[index - 1].id]));

// The furthest open level: where the journey has got to.
export function frontier(levels, kept) {
  let index = 0;
  while (isOpen(levels, kept, index + 1)) index++;
  return index;
}
