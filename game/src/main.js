// Gobble Dash — game loop and state machine.
// One clear job: own the loop, the screens (title / play / paused / caught /
// escaped), input wiring and the deterministic ?shot= mode used for screenshots.
import { CONFIG } from './config.js';
import { World } from './world.js';
import { Input } from './input.js';
import { render, setMutedLabel } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const C = CONFIG;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot'); // title | play | caught | escaped | null
const seed = parseInt(params.get('seed') || '20261128', 10);

const input = new Input(canvas);
const world = new World(seed);

let state = 'title'; // title | play | paused | caught | escaped
let time = 0;
let last = performance.now();
let best = 0;
let isNewBest = false;
let shotSettled = false;

try {
  best = parseInt(localStorage.getItem('gobble-dash-best') || '0', 10) || 0;
} catch (_) {
  best = 0;
}

function saveBest() {
  const score = Math.floor(world.score);
  if (score > best) {
    best = score;
    isNewBest = true;
    try {
      localStorage.setItem('gobble-dash-best', String(best));
    } catch (_) {
      /* best score is a nicety */
    }
  }
}

function updateMutedLabel() {
  setMutedLabel(isMuted() ? 'M — sound off' : 'M — mute');
}
updateMutedLabel();

function startRun() {
  world.reset();
  isNewBest = false;
  state = 'play';
  world.showBanner('RUN, TILLY!', 'Farmer Bram is right behind you…');
  sfx.gobble();
}

function endRun(won) {
  saveBest();
  state = won ? 'escaped' : 'caught';
  if (won) sfx.escaped();
  else sfx.caught();
}

// Drain world events into sounds.
function playEvents() {
  for (const e of world.events) {
    if (e === 'jump') sfx.jump();
    else if (e === 'land') sfx.land();
    else if (e === 'slam') sfx.land();
    else if (e === 'pickup') sfx.pickup();
    else if (e === 'drumstick') sfx.drumstick();
    else if (e === 'heart') sfx.heart();
    else if (e === 'hit') sfx.hit();
    else if (e === 'spotted') sfx.spotted();
    else if (e === 'stage') sfx.stage();
    else if (e === 'thud') sfx.land();
  }
  world.events.length = 0;
}

function handleInput() {
  if (input.wasPressed('KeyM')) {
    setMuted(!isMuted());
    updateMutedLabel();
  }

  if (state === 'title') {
    if (
      input.wasPressed('Enter', 'Space') ||
      input.clickedButton('start') ||
      (input.clickedAnywhere() && !shotMode)
    ) {
      sfx.click();
      startRun();
    }
  } else if (state === 'play') {
    if (input.wasPressed('KeyP', 'Escape')) {
      state = 'paused';
      sfx.click();
    } else if (input.wasPressed('ArrowUp', 'KeyW')) {
      world.laneUp();
    } else if (input.wasPressed('ArrowDown', 'KeyS')) {
      world.laneDown();
    } else if (input.wasPressed('Space', 'ArrowLeft')) {
      world.jump();
    } else if (input.wasPressed('ArrowRight')) {
      world.slam();
    } else if (input.clickedAnywhere()) {
      world.jump();
    }
  } else if (state === 'paused') {
    if (input.wasPressed('KeyP', 'Escape', 'Enter', 'Space')) state = 'play';
  } else if (state === 'caught' || state === 'escaped') {
    if (
      input.wasPressed('KeyR', 'Enter', 'Space') ||
      input.clickedButton('again')
    ) {
      sfx.click();
      startRun();
    }
  }
}

// --- deterministic screenshot mode ------------------------------------------
// ?shot=title  -> the title screen, frozen.
// ?shot=play   -> a seeded run plays itself (autopilot) for a few seconds.
// ?shot=caught -> a seeded run is forced into a stumble until caught.
// ?shot=escaped -> the run starts 6m short of the forest and escapes.
function setupShotMode() {
  if (!shotMode) return;
  if (shotMode === 'title') {
    state = 'title';
  } else if (shotMode === 'play') {
    startRun();
  } else if (shotMode === 'caught') {
    startRun();
    world.hearts = 1;
    world.farmerGap = 130;
    // A wall the autopilot cannot dodge: tall ovens in every lane,
    // spaced so each oven's HOT! door stays readable.
    for (const lane of [0, 1, 2]) world.spawnObstacle('oven', lane, 700 + lane * 130);
  } else if (shotMode === 'escaped') {
    startRun();
    world.distance = C.ESCAPE_DISTANCE - 6;
    world.score = 940;
    world.corn = 23;
    world.hearts = 2;
  }
  document.title = `Gobble Dash — shot:${shotMode}`;
}

function tickShotMode(dt) {
  if (!shotMode || shotSettled) return;
  if (shotMode === 'play') {
    world.autopilot();
    if (time > 7) {
      // Freeze a lively mid-run frame: stop the clock, keep the picture.
      shotSettled = true;
    }
  } else if (shotMode === 'caught') {
    if (world.caught) {
      endRun(false);
      shotSettled = true;
    } else if (time > 12) {
      // Safety net: force the ending rather than hang.
      world.hearts = 0;
      endRun(false);
      shotSettled = true;
    }
  } else if (shotMode === 'escaped') {
    if (world.escaped) {
      endRun(true);
      shotSettled = true;
    } else if (time > 12) {
      world.distance = C.ESCAPE_DISTANCE;
      endRun(true);
      shotSettled = true;
    }
  }
}

function frame(now) {
  const rawDt = (now - last) / 1000;
  last = now;
  // In shot mode the headless renderer draws slowly (a frame can take ~1s),
  // so advance the world in wall-clock time with fixed substeps: without
  // this the game would barely move between screenshots.
  const simDt = shotMode ? Math.min(rawDt, 1.0) : Math.min(rawDt, 0.05);
  if (!shotSettled) time += simDt;

  if (state === 'play' && !shotSettled) {
    handleInput();
    tickShotMode(simDt);
    if (state === 'play') {
      let remaining = simDt;
      while (remaining > 0) {
        const step = Math.min(remaining, 1 / 30);
        world.update(step);
        remaining -= step;
      }
      playEvents();
      if (world.escaped) endRun(true);
      else if (world.caught) endRun(false);
    }
  } else if (state !== 'play') {
    handleInput();
    tickShotMode(simDt);
  }

  render(ctx, world, { state, time, isNewBest }, input, best);
  input.endFrame();
  requestAnimationFrame(frame);
}

setupShotMode();
requestAnimationFrame(frame);
