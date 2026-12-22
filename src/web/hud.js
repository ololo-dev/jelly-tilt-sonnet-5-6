// The readouts around the picture.
import { centre } from '../core/softbody.js';
import { deckAt } from '../core/things/ferry.js';
import { STARS } from '../core/progress.js';
import { seconds } from './text.js';
import { DT, RULES, chargeLevel, remaining, timeOf } from '../core/world.js';

// The things in the way, as small marks on the map.
function mark(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

const MAP = {
  spring: (ctx, t, { sx, sy }) => mark(ctx, '#e8851a', sx(t.x), sy(t.y) - 2, sx(t.x + t.width) - sx(t.x), 4),
  wind: (ctx, t, { sx, sy }) => mark(ctx, 'rgba(90,150,200,0.45)', sx(t.x), sy(t.y + t.height), sx(t.x + t.width) - sx(t.x), sy(t.y) - sy(t.y + t.height)),
  thorns: (ctx, t, { sx, sy }) => mark(ctx, '#6d2f55', sx(t.x), sy(t.y) - 5, sx(t.x + t.width) - sx(t.x), 5),
  ferry(ctx, t, { sx, sy, clock }) {
    const { x, y } = deckAt(t, clock);
    mark(ctx, '#a8672f', sx(x), sy(y) - 2, sx(x + t.width) - sx(x), 3);
  },
};

function drawMap(canvas, world, ratio) {
  const { clientWidth: w, clientHeight: h } = canvas;
  if (canvas.width !== w * ratio || canvas.height !== h * ratio) {
    canvas.width = w * ratio;
    canvas.height = h * ratio;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const { geometry } = world;
  // As tall as the ground climbs, not counting the walls at the two ends.
  const reach = Math.max(9, ...geometry.line.slice(1, -1).map(([, y]) => y - geometry.lowest + 4));
  const sx = (x) => 6 + (x / geometry.maxX) * (w - 12);
  const sy = (y) => h - 5 - ((y - geometry.lowest + 0.6) / reach) * (h - 8);
  const dot = (x, y, r, color) => {
    ctx.beginPath();
    ctx.arc(sx(x), sy(y), r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  ctx.beginPath();
  for (const [x, y] of geometry.line) ctx.lineTo(sx(x), sy(y));
  ctx.lineTo(sx(geometry.maxX), h);
  ctx.lineTo(sx(0), h);
  ctx.fillStyle = '#c9dc9a';
  ctx.fill();
  ctx.strokeStyle = '#4f6b3f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#7d6f86';
  for (const rock of geometry.rocks) {
    const [left, right, low] = [Math.min(...rock.xs), Math.max(...rock.xs), Math.min(...rock.ys)];
    ctx.fillRect(sx(left), 3, sx(right) - sx(left), sy(low) - 3);
  }
  for (const thing of world.things) MAP[thing.kind](ctx, thing, { sx, sy, clock: world.steps * DT });
  for (const berry of world.berries) if (!berry.eaten) dot(berry.x, berry.y, 2.5, '#4b55c8');
  ctx.fillStyle = '#ffb21f';
  ctx.fillRect(sx(world.flag.x), sy(world.flag.y) - 13, 8, 6);
  ctx.fillRect(sx(world.flag.x) - 1, sy(world.flag.y) - 13, 2, 13);
  for (const blob of world.blobs) {
    const c = centre(blob);
    dot(c.x, c.y, 2.5 + Math.sqrt(blob.size) * 1.4, '#e03a68');
  }
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// What to say about an event, if anything.
const NEWS = {
  lost: (world) => (remaining(world) ? `Down the pit! ${remaining(world)} jelly left` : null),
  over: () => 'All lost: the level starts over',
  gate: () => 'The gate gives way!',
  home: (world) => (world.blobs.length ? `${world.arrived} home, ${remaining(world)} to go` : null),
};

export function createHud(root) {
  const el = (id) => root.getElementById(id);
  const text = (id, value) => {
    const node = el(id);
    if (node.textContent !== value) node.textContent = value;
  };
  let toastFor = 0;
  let bumped = false;

  function counts(world) {
    text('time', timeOf(world).toFixed(2));
    text('par', `/ par ${world.level.par}`);
    text('level-name', `${world.level.id} · ${world.level.name}`);
    text('berries', `${world.eaten}/${world.berries.length}`);
    text('left', String(remaining(world)));
    text('home', String(world.arrived));
  }

  function title({ result, hasNext, index, levels }) {
    if (result.watching !== null) return `${result.watching}’s run`;
    return hasNext ? `${levels[index].name}: done!` : 'You reached the summit!';
  }

  function finishCard(session) {
    const { result, hasNext } = session;
    el('finish').hidden = !result;
    if (!result) return;
    text('finish-title', title(session));
    for (const star of STARS) el(`star-${star}`).classList.toggle('won', result.stars[star]);
    text('finish-berries', `Berries ${result.berries}/${result.of}`);
    text('finish-par', `Par ${result.par} s`);
    text('finish-time', seconds(result.time));
    text('finish-more', [`${result.arrived} arrived`, plural(result.bumps, 'bump'), result.isBest && 'best yet!'].filter(Boolean).join(' · '));
    const watched = result.watching !== null;
    el('next').hidden = !hasNext;
    el('next').classList.toggle('lead', hasNext);
    el('to-board').classList.toggle('lead', watched);
    el('to-map').classList.toggle('lead', !watched && !hasNext);
  }

  return {
    say(events, world) {
      for (const { type } of events) {
        const news = NEWS[type]?.(world);
        if (!news) continue;
        text('toast', news);
        toastFor = 2.2;
      }
    },
    update(session, held, { ratio, dt }) {
      const { world, demo, watching } = session;
      counts(world);
      finishCard(session);
      toastFor = Math.max(0, toastFor - dt);
      el('toast').hidden = toastFor === 0 || world.finished;
      el('demo-note').hidden = (!demo && watching === null) || world.finished;
      text('demo-note', watching === null ? 'Demo · tilt to take over' : `Watching ${watching} · ✕ stop`);
      el('demo').disabled = watching !== null;
      el('demo').setAttribute('aria-pressed', String(demo));
      for (const [id, on] of [['tilt-left', held.left], ['tilt-right', held.right], ['split', held.split], ['gather', held.gather]]) {
        el(id).classList.toggle('held', Boolean(on));
      }
      const charge = el('charge');
      charge.hidden = world.charge < RULES.minCharge;
      charge.style.setProperty('--fill', chargeLevel(world));
      // The bump has been found: stop explaining it.
      bumped ||= world.bumps > 0;
      el('hint').classList.toggle('quiet', bumped);
      drawMap(el('map'), world, ratio);
    },
  };
}
