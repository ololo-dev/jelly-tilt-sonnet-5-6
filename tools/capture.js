// Takes the stills and recordings of the running game.
//   node tools/capture.js [outDir] [--stills] [--only=things]      (default docs)
// writes outDir/demo (level 1), outDir/split (level 2), outDir/things (3 to 6),
// outDir/world (the map, the stars after a level and a late level),
// outDir/board (the name, the tables and a run watched), outDir/living (the
// three regions, a creature, less motion) and outDir/music (the controls of
// music and sounds, and pause; a recording carries no sound). The server it
// starts keeps its tables in memory, so the real ones are not touched.
import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createGameServer } from '../server.js';

const args = process.argv.slice(2);
const root = args.find((arg) => !arg.startsWith('--')) ?? 'docs';
const only = args.find((arg) => arg.startsWith('--only='))?.slice(7);
const DESKTOP = { viewport: { width: 1280, height: 720 } };
const PHONE = { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const STARS = { finish: true, berries: true, par: true };
// A record with the first `count` levels finished, as the page would have kept it.
const finished = (count, stars = () => STARS) =>
  Object.fromEntries(Array.from({ length: count }, (_, i) => [i + 1, { best: 12 + ((i * 7) % 11) * 1.3, stars: stars(i) }]));
const ALL_OPEN = finished(12);
const HALF = finished(6, (i) => ({ finish: true, berries: i !== 2, par: i % 2 === 0 }));

// Each still: file name, and a test of the game's state that says when to take
// it (and how long after). `desktop` lists them by level; `video` is the levels
// one recording plays through.
const SHOTS = {
  demo: {
    desktop: {
      1: [
        ['1-tilt.png', (s) => Math.abs(s.tilt) > 0.5 && s.blobs[0].x > 11.5],
        ['2-ledge.png', (s) => s.blobs[0]?.x > 29.5 && s.blobs[0].y > 4.4],
        ['3-flag.png', (s) => s.finished, 1800],
      ],
    },
    phone: [1, '4-phone.png', (s) => s.blobs[0]?.x > 9.5],
    video: [1],
  },
  split: {
    desktop: {
      2: [
        ['1-squeeze.png', (s) => s.steps > 1160 && s.blobs.length === 1 && s.blobs[0].x > 19],
        ['2-inside.png', (s) => s.blobs.filter((b) => b.x > 21.6 && b.x < 23.8).length >= 2],
        ['3-finished.png', (s) => s.finished, 1800],
      ],
    },
    phone: [2, '4-phone.png', (s) => s.blobs.length === 7, 500],
    video: [2],
  },
  things: {
    desktop: {
      3: [['1-spring.png', (s) => s.blobs[0]?.x > 16.8 && s.blobs[0].y > 3.9]],
      4: [['2-wind.png', (s) => s.blobs.length === 4 && s.blobs.some((b) => b.y > 6)]],
      5: [['3-thorns.png', (s) => s.eaten === 2 && s.blobs[0].size === 2 && s.blobs[0].x > 8.8]],
      6: [['4-ferry.png', (s) => s.blobs[0]?.x > 23.5]],
    },
    phone: [4, '5-phone.png', (s) => s.blobs.length === 4 && s.blobs.some((b) => b.y > 6)],
    video: [3, 4, 5, 6],
  },
};

const until = (page, test) => page.waitForFunction(`(${test})(window.dollop.state)`, null, { polling: 'raf', timeout: 90_000 });

// The game on its map, with `kept` as what the browser remembers.
async function open(browser, url, options, kept = ALL_OPEN) {
  const context = await browser.newContext(options);
  await context.addInitScript((record) => localStorage.setItem('dollop.world', record), JSON.stringify(kept));
  const page = await context.newPage();
  page.on('pageerror', (error) => {
    console.error('page error:', error.message);
    process.exitCode = 1;
  });
  await page.goto(url);
  await page.waitForFunction(() => window.dollop);
  return { context, page };
}

// Presses a level on the map.
async function enter(page, level) {
  await page.locator(`button[data-level="${level}"]`).click();
  await page.waitForFunction(() => window.dollop.state.screen === 'play');
}

async function take(page, out, [name, test, after = 0]) {
  await until(page, test);
  await page.waitForTimeout(after);
  await page.screenshot({ path: join(out, name) });
}

async function stills(browser, url, out, { desktop, phone: [level, ...shot] }) {
  for (const [wideLevel, shots] of Object.entries(desktop)) {
    const wide = await open(browser, url, DESKTOP);
    await enter(wide.page, wideLevel);
    await wide.page.keyboard.press('KeyP');
    for (const each of shots) await take(wide.page, out, each);
    await wide.context.close();
  }

  const narrow = await open(browser, url, PHONE);
  await enter(narrow.page, level);
  await narrow.page.locator('#demo').tap();
  await take(narrow.page, out, shot);
  await narrow.context.close();
}

// Records `script` playing on a desktop page into out/demo.webm.
async function record(browser, url, out, kept, script) {
  const dir = join(out, '.video');
  const { context, page } = await open(browser, url, { ...DESKTOP, recordVideo: { dir, size: DESKTOP.viewport } }, kept);
  await script(page);
  const video = page.video();
  await context.close();
  await rename(await video.path(), join(out, 'demo.webm'));
  await rm(dir, { recursive: true, force: true });
}

// The levels of a set, one after another in demo mode.
const playThrough = (levels) => async (page) => {
  await enter(page, levels[0]);
  await page.keyboard.press('KeyP');
  for (const level of levels) {
    await until(page, `(s) => s.level === ${level} && s.finished`);
    await page.waitForTimeout(2500);
    // Demo mode carries on into the next level.
    if (level !== levels.at(-1)) await page.keyboard.press('Enter');
  }
};

// The map, a level started from it, its stars, and the next one open on the map.
async function journey(page) {
  await page.waitForTimeout(2500);
  await enter(page, 5);
  await page.keyboard.press('KeyP');
  await until(page, '(s) => s.finished');
  await page.waitForTimeout(3000);
  await page.locator('#to-map').click();
  await page.waitForTimeout(3000);
}

async function world(browser, url, out, video) {
  const wide = await open(browser, url, DESKTOP, HALF);
  await wide.page.waitForTimeout(700);
  await wide.page.screenshot({ path: join(out, '1-map.png') });
  await enter(wide.page, 3);
  await wide.page.keyboard.press('KeyP');
  await take(wide.page, out, ['3-stars.png', (s) => s.finished, 1800]);
  await wide.context.close();

  const late = await open(browser, url, DESKTOP);
  await enter(late.page, 9);
  await late.page.keyboard.press('KeyP');
  await take(late.page, out, ['2-late-level.png', (s) => s.blobs[0]?.x > 18]);
  await late.context.close();

  const narrow = await open(browser, url, PHONE, HALF);
  await narrow.page.waitForTimeout(700);
  await narrow.page.screenshot({ path: join(out, '4-map-phone.png') });
  await narrow.context.close();

  if (video) await record(browser, url, out, finished(4), journey);
}

const HELD = { none: [], left: ['ArrowLeft'], right: ['ArrowRight'], both: ['ArrowLeft', 'ArrowRight'] };

// Plays a level of tilts and bumps with real key presses, at the times its
// walkthrough has them. Demo runs are not ranked, so the tables need this.
async function byHand(page, level) {
  const { walkthrough } = JSON.parse(await readFile(new URL(`../levels/level${level}.json`, import.meta.url), 'utf8'));
  let down = [];
  for (const [step, move] of walkthrough) {
    await until(page, `(s) => s.steps >= ${step} || s.finished`);
    for (const key of down.filter((k) => !HELD[move].includes(k))) await page.keyboard.up(key);
    for (const key of HELD[move].filter((k) => !down.includes(k))) await page.keyboard.down(key);
    down = HELD[move];
  }
  await until(page, '(s) => s.finished');
}

const rowsOf = async (page, milliseconds) => {
  await page.locator('#board-rows .row').first().waitFor();
  await page.waitForTimeout(milliseconds);
};

// A level finished, the name asked for, the run in the tables, an entry watched.
const tables = (out) => async (page) => {
  const still = (name) => page.screenshot({ path: join(out, name) });
  await page.waitForTimeout(1500);
  await enter(page, 1);
  await byHand(page, 1);
  await page.locator('#naming[open]').waitFor();
  await page.keyboard.type('Dewdrop', { delay: 110 });
  await page.waitForTimeout(600);
  await still('1-name.png');
  await page.locator('#name-ok').click();
  await page.waitForTimeout(2500);
  await page.locator('#to-board').click();
  await rowsOf(page, 2500);
  await still('2-level-table.png');
  await page.locator('#tab-world').click();
  await rowsOf(page, 2500);
  await still('3-world-table.png');
  await page.locator('#tab-level').click();
  await rowsOf(page, 1200);
  await page.locator('#board-rows .watch').first().click();
  await until(page, '(s) => s.watching !== null && s.finished');
  await page.waitForTimeout(2500);
};

// The narrow screen looks at what the recorded run left on the server.
async function board(browser, url, out) {
  const start = { 1: { best: 30, stars: { finish: true } } };
  await record(browser, url, out, start, tables(out));
  const narrow = await open(browser, url, PHONE, {});
  await narrow.context.addInitScript(() => localStorage.setItem('dollop.name', 'Dewdrop'));
  await narrow.page.reload();
  await narrow.page.locator('#tables').tap();
  await rowsOf(narrow.page, 700);
  await narrow.page.screenshot({ path: join(out, '4-phone.png') });
  await narrow.context.close();
}

const REGIONS = {
  desktop: {
    1: [
      ['4-creature.png', (s) => s.blobs[0]?.x > 8.2, 120],
      ['1-downs.png', (s) => s.blobs[0]?.x > 22],
    ],
    5: [['2-ember.png', (s) => s.blobs[0]?.x > 9]],
    9: [['3-moon.png', (s) => s.blobs[0]?.x > 11]],
  },
  phone: [5, '6-phone.png', (s) => s.blobs[0]?.x > 12],
};

// Back to the map, then a level of the walkthrough to its flag.
async function visit(page, level) {
  if ((await page.evaluate(() => window.dollop.state.screen)) === 'play') await page.locator('#leave').click();
  await page.waitForTimeout(1500);
  await enter(page, level);
  await page.keyboard.press('KeyP');
  await until(page, '(s) => s.finished');
  await page.waitForTimeout(1500);
}

// A level of each region, then the first of them again with less motion.
async function tour(page) {
  for (const level of [1, 5, 9]) await visit(page, level);
  await page.locator('#leave').click();
  await page.locator('#map-calm').click();
  await visit(page, 1);
}

async function living(browser, url, out, video) {
  await stills(browser, url, out, REGIONS);
  const calm = await open(browser, url, { ...DESKTOP, reducedMotion: 'reduce' });
  await enter(calm.page, 1);
  await calm.page.keyboard.press('KeyP');
  await take(calm.page, out, ['5-less-motion.png', (s) => s.tilt > 0.5 && s.blobs[0].x > 11]);
  await calm.context.close();
  if (video) await record(browser, url, out, ALL_OPEN, tour);
}

// The toggles on the map and in a level, a pause, and going on.
async function controls(page) {
  const press = async (id, wait = 1200) => {
    await page.locator(`#${id}`).click();
    await page.waitForTimeout(wait);
  };
  await page.waitForTimeout(2000);
  for (const id of ['map-music', 'map-sound', 'map-music', 'map-sound']) await press(id);
  await enter(page, 1);
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(4000);
  await press('pause', 3000);
  await press('resume', 2500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(2500);
  await page.keyboard.press('Escape');
  for (const id of ['music', 'sound', 'music', 'sound']) await press(id);
  await until(page, '(s) => s.finished');
  await page.waitForTimeout(2500);
}

async function music(browser, url, out, video) {
  const wide = await open(browser, url, DESKTOP);
  await enter(wide.page, 1);
  await wide.page.keyboard.press('KeyP');
  await take(wide.page, out, ['1-controls.png', (s) => s.blobs[0]?.x > 6]);
  await wide.page.keyboard.press('Escape');
  await take(wide.page, out, ['3-paused.png', (s) => s.paused, 400]);
  await wide.context.close();

  const narrow = await open(browser, url, PHONE);
  await enter(narrow.page, 1);
  await narrow.page.locator('#demo').tap();
  await take(narrow.page, out, ['2-controls-phone.png', (s) => s.blobs[0]?.x > 6]);
  await narrow.context.close();

  if (video) await record(browser, url, out, ALL_OPEN, controls);
}

const server = createGameServer();
await new Promise((ready) => server.listen(0, ready));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
const video = !args.includes('--stills');
const wanted = (folder) => !only || folder === only;
const folderFor = async (folder) => {
  const out = join(root, folder);
  await mkdir(out, { recursive: true });
  return out;
};
try {
  for (const [folder, shots] of Object.entries(SHOTS)) {
    if (!wanted(folder)) continue;
    const out = await folderFor(folder);
    await stills(browser, url, out, shots);
    if (video) await record(browser, url, out, ALL_OPEN, playThrough(shots.video));
  }
  if (wanted('world')) await world(browser, url, await folderFor('world'), video);
  // Recorded even for stills alone: the tables are only seen by using them.
  if (wanted('board')) await board(browser, url, await folderFor('board'));
  if (wanted('living')) await living(browser, url, await folderFor('living'), video);
  if (wanted('music')) await music(browser, url, await folderFor('music'), video);
} finally {
  await browser.close();
  server.close();
}
