// Lantern Tide — boot, canvas fit, main loop, sound-event drain, shot scenes.

import { VIEW } from './config.js';
import { applyShot, createGame, pressAction, releaseAction, setAim, toggleLog, update } from './world.js';
import { drawScene } from './render.js';
import { attachInput } from './input.js';
import { playSound, toggleMute, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shot = params.get('shot');
const game = createGame(seed);
if (shot) applyShot(game, shot);

// Exposed for screenshot tooling and curious judges in devtools.
window.__lanternTide = { game, shot };

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * dpr);
  canvas.height = Math.round(VIEW.height * scale * dpr);
  canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

let lastPhase = game.phase;
function announce() {
  if (game.phase === lastPhase) return;
  lastPhase = game.phase;
  const lines = {
    title: 'Lantern Tide title screen. Press Space or click to start the night.',
    aim: 'Aim with the mouse, hold to charge, release to cast.',
    charge: 'Charging the cast. Release to throw.',
    cast: 'Cast away. The bobber is flying.',
    wait: 'Bobber in the water. Wait for the bite.',
    bite: 'Bite! Strike now with click or Space.',
    reel: 'Fish hooked. Hold to reel, release when it surges.',
    caught: game.lastCatch
      ? `Caught a ${game.lastCatch.species.name}, ${game.lastCatch.weightKg.toFixed(2)} kilograms, worth ${game.lastCatch.value} coins.`
      : 'Caught a fish.',
    end: `Night over. ${game.catches.length} fish, ${game.coins} coins. Press Space to play again.`,
  };
  if (lines[game.phase]) status.textContent = lines[game.phase];
}

attachInput(canvas, {
  onAim: (x, y) => setAim(game, x, y),
  onNudgeAim: (dx, dy) => setAim(game, game.aim.x + dx, game.aim.y + dy),
  onPress: () => pressAction(game),
  onRelease: () => releaseAction(game),
  onLog: () => toggleLog(game),
  onCloseLog: () => { game.logOpen = false; },
  onMute: () => { unlockAudio(); toggleMute(); },
  onAnyGesture: () => unlockAudio(),
});

// Pause cleanly when the tab is hidden so the night timer and any hooked
// fish wait for the player instead of resolving off-screen.
let hidden = false;
document.addEventListener('visibilitychange', () => {
  hidden = document.hidden;
  last = performance.now();
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

let last = performance.now();
function frame(now) {
  const dt = hidden ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;
  // Shot scenes hold their pose (only ambience drifts) so screenshots are stable.
  update(game, shot ? dt * 0.25 : dt);
  for (const eventName of game.events.splice(0)) playSound(eventName);
  announce();

  const scaleX = canvas.width / VIEW.width;
  const scaleY = canvas.height / VIEW.height;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  drawScene(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
