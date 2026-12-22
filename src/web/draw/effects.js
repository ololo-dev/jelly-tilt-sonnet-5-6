// The answer to each event: a burst, then thinning out. Looks only, so it may
// use Math.random; nothing here touches the rules.
import { ellipse, label, stroke } from './paint.js';

const PETALS = ['#ffc53d', '#e6436e', '#fff4d6', '#9bc25a', '#7fc4d6'];

const spread = (size) => (Math.random() - 0.5) * size;

const DRAW = {
  dust: (ctx, b, t) => ellipse(ctx, b.x, b.y, b.r * (1 + t), b.r * (1 + t), `rgba(240,228,205,${0.8 * (1 - t)})`),
  drop: (ctx, b, t) => ellipse(ctx, b.x, b.y, b.r * (1 - t), b.r * (1 - t) * 1.3, b.color),
  petal: (ctx, b, t) => ellipse(ctx, b.x, b.y, b.r * Math.abs(Math.cos(b.age * 9 + b.r * 90)) + 0.01, b.r * (1 - t * 0.5), b.color, b.age * 4),
  ring: (ctx, b, t) => {
    // Grows outwards, or closes in when `reach` is negative.
    const r = Math.max(0.05, b.r + t * b.reach);
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, r, r * b.flat, 0, 0, Math.PI * 2);
    stroke(ctx, `rgba(255,250,235,${1 - t})`, 0.1 * (1 - t) + 0.01);
  },
  words: (ctx, b, t) => {
    label(ctx, b.text, b.x, b.y - 0.04, b.r * 1.08, `rgba(42,34,51,${1 - t * t})`);
    label(ctx, b.text, b.x, b.y, b.r, `rgba(255,247,232,${1 - t * t})`);
  },
};

function createBits() {
  let bits = [];
  const add = (kind, count, make) => {
    for (let i = 0; i < count; i++) bits.push({ kind, age: 0, vx: 0, vy: 0, fall: 0, ...make(i) });
  };
  return {
    add,
    dust: (x, y, count, force) =>
      add('dust', count, () => ({ x: x + spread(0.5), y: y + spread(0.1), vx: spread(force), vy: Math.random() * force * 0.2, r: 0.06 + Math.random() * 0.09, life: 0.3 + Math.random() * 0.3 })),
    drops: (x, y, count, force, color = '#e6436e') =>
      add('drop', count, () => ({ x: x + spread(0.4), y: y + spread(0.4), vx: spread(force), vy: spread(force) + 1, r: 0.04 + Math.random() * 0.04, life: 0.6, fall: 10, color })),
    ring: (x, y, r, reach, flat = 1, life = 0.35) => add('ring', 1, () => ({ x, y, r, reach, flat, life })),
    words: (x, y, text, r = 0.6) => add('words', 1, () => ({ x, y, text, r, vy: 1.1, life: 1.1 })),
    petals: (x, y, count) =>
      add('petal', count, (i) => ({ x: x + spread(0.4), y, vx: spread(6), vy: 2 + Math.random() * 6, r: 0.07 + Math.random() * 0.05, life: 1.6 + Math.random() * 1.6, fall: 7, color: PETALS[i % PETALS.length] })),
    clear() {
      bits = [];
    },
    update(dt) {
      for (const b of bits) {
        b.age += dt;
        b.vy -= b.fall * dt;
        if (b.kind === 'petal') {
          b.vx *= Math.exp(-dt * 1.5);
          b.vy = Math.max(b.vy, -1.2);
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      bits = bits.filter((b) => b.age < b.life);
    },
    draw(ctx) {
      for (const b of bits) DRAW[b.kind](ctx, b, b.age / b.life);
    },
  };
}

export function createEffects() {
  const bits = createBits();
  let shake = 0;
  let age = 0;
  // wince: blob id -> seconds left; sunk: gate index -> how far down, 0..1;
  // squash: spring index -> seconds since it last threw something
  // bump: the strength of a bump the scenery has yet to feel
  const state = { wince: new Map(), sunk: new Map(), squash: new Map(), landed: new Set(), bump: 0, reachedFor: null };
  const jolt = (amount) => {
    shake = Math.max(shake, amount);
  };
  // Gates shut again, flag at rest: nothing is left over from the last attempt.
  const forget = () => {
    state.wince.clear();
    state.sunk.clear();
    state.squash.clear();
    state.landed.clear();
    state.bump = 0;
    state.reachedFor = null;
  };

  const answers = {
    jolt: ({ strength }) => {
      state.bump = strength;
      jolt(0.08 + strength * 0.14);
    },
    throw: ({ x, y, speed, radius }) => {
      bits.dust(x, y - radius + 0.05, 8 + Math.round(speed), 3);
      bits.drops(x, y - radius * 0.6, 7, 3);
      bits.ring(x, y - radius + 0.05, radius * 0.6, 1.2, 0.28);
    },
    hit: ({ x, y, impact, id }) => {
      if (impact < 2) return;
      state.landed.add(id);
      bits.dust(x, y, Math.min(10, Math.round(impact * 1.5)), impact * 0.5);
      if (impact > 3.2) {
        jolt(impact * 0.012);
        state.wince.set(id, 0.35);
      }
    },
    eat: ({ x, y, size }) => {
      bits.drops(x, y + 0.3, 6, 6, '#7d86f0');
      bits.ring(x, y, 0.2, 0.9);
      bits.words(x, y + 0.9, `${size}!`);
    },
    split: ({ x, y, size }) => {
      bits.drops(x, y, 6 * size, 8);
      bits.ring(x, y, 0.4, 2.2);
      bits.words(x, y + 1.4, 'pop!');
      jolt(0.16);
    },
    gather: ({ x, y, size }) => {
      bits.ring(x, y, 1.8, -1.5);
      bits.drops(x, y, 6 + size, 3);
    },
    gate: ({ x, y, gate }) => {
      state.sunk.set(gate, 0.001);
      bits.dust(x + 0.3, y + 0.1, 24, 5);
      bits.words(x - 1, y + 3, 'clunk!', 0.8);
      jolt(0.2);
    },
    home: ({ x, y, size }) => {
      state.reachedFor = 0;
      bits.petals(x, y + 0.4, 20 + size * 8);
      bits.ring(x, y, 0.3, 1.6);
      bits.words(x, y + 1.6, `+${size}`, 0.8);
    },
    lost: ({ x, y, size }) => {
      bits.words(x, y + 9, `−${size}`, 0.9);
      jolt(0.1);
    },
    bounce: ({ x, y, speed, thing }) => {
      state.squash.set(thing, 0);
      bits.ring(x, y, 0.5, 1.3, 0.35);
      bits.dust(x, y - 0.25, 8, 3);
      bits.words(x, y + 1.3, 'boing!');
      jolt(speed * 0.008);
    },
    prick: ({ x, y, id }) => {
      bits.drops(x, y, 14, 7);
      bits.ring(x, y, 0.2, 1.1);
      bits.words(x, y + 1.3, '−1', 0.8);
      state.wince.set(id, 0.8);
      jolt(0.14);
    },
    finish: ({ x, y }) => bits.petals(x, y + 1.5, 90),
    over: forget,
  };

  return {
    state,
    take(events) {
      for (const event of events) answers[event.type]?.(event);
    },
    clear() {
      bits.clear();
      shake = 0;
      forget();
    },
    update(dt) {
      age += dt;
      shake *= Math.exp(-dt * 14);
      for (const [id, left] of state.wince) {
        if (left > dt) state.wince.set(id, left - dt);
        else state.wince.delete(id);
      }
      for (const [thing, since] of state.squash) state.squash.set(thing, since + dt);
      for (const [gate, sunk] of state.sunk) state.sunk.set(gate, Math.min(1, sunk + dt * 1.6));
      if (state.reachedFor !== null) state.reachedFor += dt;
      bits.update(dt);
    },
    // Camera jolt, in metres.
    offset: () => ({ x: Math.sin(age * 83) * shake * 0.4, y: Math.cos(age * 67) * shake }),
    draw: bits.draw,
  };
}
