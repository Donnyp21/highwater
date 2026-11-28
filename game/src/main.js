// Boot: create the game, wire the keyboard, mouse and pointer lock, and run one fixed-step loop.
// ?seed=N fixes the island; ?shot=start|play|end stages that real screen and sets window.__shotReady
// after a couple of painted frames, for the screenshot tool.
import { STEP, VIEW } from './config.js';
import { Game } from './game.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('scene');
const game = new Game(canvas, seed);
window.__highwater = game;

const keys = new Set();
const mouse = { dx: 0, dy: 0 };
const pending = { mine: false, place: false };

function controls() {
  const forward = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
  const right = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  return { forward, right, jump: keys.has('Space'), sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') };
}

function takeActions() {
  const actions = { mine: pending.mine, place: pending.place };
  pending.mine = false;
  pending.place = false;
  return actions;
}

function lock() {
  if (document.pointerLockElement === canvas) return;
  const request = canvas.requestPointerLock?.();
  if (request && typeof request.catch === 'function') request.catch(() => {});
}

function startRun() {
  game.begin();
  lock();
}

document.getElementById('play').addEventListener('click', startRun);
document.getElementById('restart').addEventListener('click', startRun);
document.getElementById('resume').addEventListener('click', () => {
  game.togglePause();
  lock();
});

window.addEventListener('resize', () => game.resize());

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') event.preventDefault();
  keys.add(event.code);
  if (event.code.startsWith('Digit')) {
    const index = Number.parseInt(event.code.slice(5), 10) - 1;
    if (index >= 0 && index < 7) game.selectSlot(index);
  }
  if (event.code === 'Escape' && game.mode === 'play') game.togglePause();
});

window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());

canvas.addEventListener('mousedown', (event) => {
  if (game.mode !== 'play') return;
  if (document.pointerLockElement !== canvas) {
    lock();
    return;
  }
  if (event.button === 0) pending.mine = true;
  if (event.button === 2) pending.place = true;
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

document.addEventListener('mousemove', (event) => {
  if (document.pointerLockElement !== canvas) return;
  mouse.dx += event.movementX;
  mouse.dy += event.movementY;
});

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement !== canvas && game.mode === 'play') game.togglePause();
});

function runShots(name) {
  stageShot(name, game);
  let painted = 0;
  let last = performance.now();
  function paint(now) {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    game.tick(game.mode === 'play' ? 0 : 0, { forward: 0, right: 0, jump: false, sprint: false }, null);
    game.sky.update(dt, game.player.isUnderwater(game.sea.level));
    game.sea.update(dt, false);
    game.renderFrame();
    painted += 1;
    if (painted === 1) {
      // Let the staged DOM and the first geometry settle, then paint the declared frame.
      window.__shotReady = false;
    }
    if (painted >= 3) window.__shotReady = true;
    requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, 0.25);
    last = now;

    if (mouse.dx !== 0 || mouse.dy !== 0) {
      if (game.mode === 'play') game.player.look(mouse.dx, mouse.dy);
      mouse.dx = 0;
      mouse.dy = 0;
    }

    accumulator += elapsed;
    while (accumulator >= STEP) {
      // Screenshot staging pauses the clock itself; a normal frame always steps.
      game.tick(STEP, controls(), takeActions());
      accumulator -= STEP;
    }
    game.renderFrame();
  }
  requestAnimationFrame(frame);
}

if (shot) runShots(shot);
else runGame();

export { VIEW };
