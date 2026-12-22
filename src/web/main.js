// The page: shows the map, and on it starts levels; reads the controls, steps the
// world by the clock and draws it.
import { createClock } from '../core/clock.js';
import { loadLevels } from '../core/levels.js';
import { createSession } from '../core/session.js';
import { centre } from '../core/softbody.js';
import { DT } from '../core/world.js';
import { createClient } from './board/client.js';
import { createNaming } from './board/naming.js';
import { createEngine } from './sound/engine.js';
import { createSoundtrack } from './sound/soundtrack.js';
import { createPanel } from './board/panel.js';
import { createRanking } from './board/ranking.js';
import { createCalm } from './calm.js';
import { viewport } from './camera.js';
import { createEffects } from './draw/effects.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createMap } from './map/map.js';
import { createPause } from './pause.js';
import { createScene } from './scene.js';
import { createStorage } from './storage.js';

const byId = (id) => document.getElementById(id);
const canvas = byId('view');
const read = (name) => fetch(`levels/${name}`).then((response) => response.json());
const storage = createStorage(() => window.localStorage);
const calm = createCalm(storage, window.matchMedia('(prefers-reduced-motion: reduce)'));
const session = createSession(await loadLevels(read), storage.load());
const clock = createClock(DT);
const effects = createEffects();
const scene = createScene(canvas.getContext('2d'), effects);
const hud = createHud(document);
const engine = createEngine({ Context: window.AudioContext ?? window.webkitAudioContext, prefs: storage.audio, target: window });
const soundtrack = createSoundtrack(engine);
const pause = createPause(document, () => {
  engine.halt(pause.halted);
  clock.rest();
  previous = null;
});

let view;
let ratio = 1;
let idle = 0;
let time = 0;
let previous = null;
let onMap = true;
// The controls of the last step taken, which in demo mode are the walkthrough's.
let held = {};
let splitShown = 0;

function resize() {
  ratio = Math.min(window.devicePixelRatio || 1, 2);
  const { clientWidth, clientHeight } = canvas;
  canvas.width = Math.round(clientWidth * ratio);
  canvas.height = Math.round(clientHeight * ratio);
  view = viewport(clientWidth, clientHeight);
  if (onMap) map.show(session, session.here);
}

// Forget what belonged to the run that just ended.
function fresh() {
  pause.set(false);
  effects.clear();
  scene.reset();
}

function setScreen(next) {
  pause.set(false);
  onMap = next === 'map';
  document.body.classList.toggle('on-map', onMap);
}

function enter(may) {
  if (!may) return;
  fresh();
  setScreen('play');
}

const client = createClient(window.fetch.bind(window));
const naming = createNaming(document, storage);
const panel = createPanel(document, {
  client,
  levels: session.levels,
  me: () => storage.name(),
  rename: () => naming.ask(),
  watch(index, run) {
    session.watch(index, run.moves, run.name);
    enter(true);
  },
});
const ranking = createRanking({
  client,
  storage,
  ask: () => naming.ask(),
  show(line, button) {
    byId('finish-rank').textContent = line;
    byId('join').textContent = button ?? '';
    byId('join').hidden = !button;
  },
});

// Leaving the finish card waits until the name has been asked for.
const unlessAsking = (action) => () => ranking.hold() || action();

function showMap() {
  setScreen('map');
  map.show(session, session.here);
}

function toggleCalm() {
  calm.toggle();
  if (onMap) map.show(session, session.here);
}

const map = createMap(document, {
  start: (index) => enter(session.start(index)),
  forget() {
    session.forget();
    storage.clear();
    map.show(session, 0);
  },
});

const restart = unlessAsking(() => {
  session.restart();
  fresh();
});
const toggleDemo = () => {
  session.toggleDemo();
  fresh();
};
const next = unlessAsking(() => enter(Boolean(session.result) && session.next()));
const leave = unlessAsking(showMap);
const tablesHere = unlessAsking(() => panel.open(session.index));
// The banner: takes the world back from the demo, or stops a run being watched.
function stopShowing() {
  const watched = session.watching !== null;
  if (!watched) return session.takeOver();
  showMap();
  return panel.open(session.index);
}

const buttons = { left: byId('tilt-left'), right: byId('tilt-right'), split: byId('split'), gather: byId('gather') };
const input = createInput(window, buttons, {
  away: () => onMap || document.querySelector('dialog[open]') !== null,
  paused: () => pause.paused,
  play: () => session.takeOver(),
  pause: () => pause.toggle(),
  restart,
  demo: toggleDemo,
  map: leave,
  next,
});

const pressed = {
  restart,
  again: restart,
  demo: toggleDemo,
  next,
  leave,
  'to-map': leave,
  'to-board': tablesHere,
  tables: () => panel.open(session.here),
  join: () => ranking.act(byId('join').textContent),
  'demo-note': stopShowing,
  calm: toggleCalm,
  'map-calm': toggleCalm,
  pause: () => pause.toggle(),
  resume: () => pause.set(false),
  music: () => engine.toggle('music'),
  'map-music': () => engine.toggle('music'),
  sound: () => engine.toggle('sound'),
  'map-sound': () => engine.toggle('sound'),
};
for (const [id, action] of Object.entries(pressed)) {
  byId(id).addEventListener('click', (event) => {
    action();
    event.currentTarget.blur();
  });
}

function advance(now) {
  // The clock runs on under the map, so that no time is owed on coming back.
  for (let n = clock.steps(now); n > 0 && !onMap && !pause.halted; n--) {
    held = session.advance(input.controls());
    if (held.split) splitShown = 0.2;
    const { events } = session.world;
    effects.take(events);
    soundtrack.hear(events);
    hud.say(events, session.world);
    if (events.some((event) => event.type === 'finish')) {
      storage.save(session.kept);
      ranking.finished(session.result);
    }
    idle = held.left || held.right || held.gather ? 0 : idle + DT;
  }
}

// The buttons and the page say what is on; its own animations stop with the rest.
function showChoices() {
  const pressedNow = {
    calm: calm.on, 'map-calm': calm.on,
    music: engine.on('music'), 'map-music': engine.on('music'),
    sound: engine.on('sound'), 'map-sound': engine.on('sound'),
    pause: pause.paused,
  };
  for (const [id, on] of Object.entries(pressedNow)) byId(id).setAttribute('aria-pressed', String(on));
  document.body.classList.toggle('calm', calm.on);
  document.body.classList.toggle('paused', pause.paused);
  byId('paused').hidden = !pause.paused;
  // Until the first touch: there is something to hear.
  byId('sound-hint').hidden = engine.audio !== null || !(engine.on('music') || engine.on('sound'));
}

function frame(ms) {
  const now = ms / 1000;
  const dt = previous === null || pause.halted ? 0 : Math.min(now - previous, 0.1);
  previous = now;
  time += dt;
  advance(now);
  showChoices();
  soundtrack.update({ onMap, world: session.world, gathering: held.gather, result: session.result, still: pause.halted, dt });
  if (onMap) map.live(calm.on ? 0 : time);
  else {
    effects.update(dt);
    splitShown = Math.max(0, splitShown - dt);
    scene.draw(session.world, view, ratio, { dt, time, idle, gathering: held.gather, calm: calm.on });
    hud.update(session, { ...held, split: splitShown > 0 }, { ratio, dt });
  }
  requestAnimationFrame(frame);
}

// Read by the capture script to choose its moments.
window.dollop = {
  get state() {
    const { world, demo } = session;
    const blobs = world.blobs.map((blob) => ({ ...centre(blob), size: blob.size }));
    const music = engine.audio?.player.position;
    const sound = { state: engine.audio?.ctx.state ?? 'none', tune: music?.tune.name ?? null, step: music?.step ?? null, mix: music?.sounding ?? null };
    return { screen: onMap ? 'map' : 'play', paused: pause.paused, sound, calm: calm.on, level: world.level.id, demo, watching: session.watching, steps: world.steps, tilt: world.tilt, finished: world.finished, eaten: world.eaten, arrived: world.arrived, blobs };
  },
};

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
