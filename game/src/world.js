// Lantern Tide — game state and rules. Pure logic, no drawing:
// render.js reads this state, main.js feeds it input and drains events.

import { NIGHT_SECONDS, ROD_TIP, SPECIES, VIEW, WATER_BASE_Y, speciesById } from './config.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Phases: title -> aim -> charge -> cast -> wait -> bite -> reel -> caught
//         (escape / linebreak toast) -> aim ... -> end. Log is an overlay.
export function createGame(seed = 1) {
  const rand = mulberry32(seed);
  const game = {
    seed,
    rand,
    phase: 'title',
    phaseTime: 0,
    time: 0,                 // seconds since boot (drives ambience)
    nightLeft: NIGHT_SECONDS,
    score: 0,
    coins: 0,
    combo: 0,                // consecutive catches
    bestCombo: 0,
    casts: 0,
    catches: [],             // {speciesId, weightKg, value, comboMult, atNightSecond}
    dex: {},                 // speciesId -> {count, bestKg}
    logOpen: false,
    message: '',
    messageTime: 0,
    events: [],              // sound / fx event names for main.js
    aim: { x: 760, y: 560 },
    lanternX: 760,           // where the lantern glow is thrown on the water
    charge: 0,               // 0..1 while holding to cast
    bobber: null,            // {x, y, vx, vy, state}
    castFrom: { x: ROD_TIP.x, y: ROD_TIP.y },
    castTarget: { x: 760, y: 560 },
    castT: 0,
    biteIn: 0,               // seconds until the bite while waiting
    nibbleIn: 0,
    biteWindow: 0,           // seconds left to strike
    hooked: null,            // {species, weightKg, distance, tension, stamina, surge, surgeIn, fishX, fishY}
    lastCatch: null,         // showcase payload
    ambientFish: [],
    particles: [],
    ripples: [],
    fireflies: [],
    stars: [],
    shootingStar: null,
    shootingIn: 6 + rand() * 10,
    rodBend: 0,
    shake: 0,
  };
  for (let i = 0; i < 150; i += 1) {
    game.stars.push({ x: rand() * VIEW.width, y: rand() * 360, r: 0.6 + rand() * 1.5, tw: rand() * Math.PI * 2 });
  }
  for (let i = 0; i < 26; i += 1) {
    game.fireflies.push({
      x: 40 + rand() * 1200, y: 300 + rand() * 220,
      phase: rand() * Math.PI * 2, speed: 0.3 + rand() * 0.7, drift: rand() * Math.PI * 2,
    });
  }
  for (let i = 0; i < 14; i += 1) game.ambientFish.push(spawnAmbientFish(game, true));
  return game;
}

function spawnAmbientFish(game, anywhere = false) {
  const r = game.rand;
  const species = SPECIES[Math.floor(r() * 8)]; // mostly humble silhouettes
  return {
    speciesId: species.id,
    x: anywhere ? 360 + r() * 880 : (r() < 0.5 ? 350 : 1260),
    depth: 0.15 + r() * 0.75,
    dir: r() < 0.5 ? 1 : -1,
    speed: 14 + r() * 30,
    phase: r() * Math.PI * 2,
    size: 0.5 + r() * 0.8,
  };
}

// Moon phase 0..1 across the night; full moon near the middle.
export function moonPhase(game) {
  const elapsed = NIGHT_SECONDS - game.nightLeft;
  return clamp(elapsed / NIGHT_SECONDS, 0, 1);
}

// Tide height -1..1: rises and falls twice a night, lifting the waterline.
export function tideLevel(game) {
  return Math.sin(moonPhase(game) * Math.PI * 4 - Math.PI / 2);
}

export function waterY(game) {
  return WATER_BASE_Y + tideLevel(game) * 13;
}

// How lively the lake is right now: high tide + full moon = busy water.
export function activityLevel(game) {
  const moon = 1 - Math.abs(moonPhase(game) - 0.5) * 2; // 0 at edges, 1 mid-night
  return clamp(0.55 + tideLevel(game) * 0.28 + moon * 0.45, 0.25, 1.5);
}

export function comboMultiplier(game) {
  return 1 + Math.min(game.combo, 8) * 0.25; // x1 .. x3
}

function say(game, text, seconds = 2.6) {
  game.message = text;
  game.messageTime = seconds;
}

function emit(game, name) {
  game.events.push(name);
}

export function burst(game, x, y, count, color, speed = 120, gravity = 260, life = 0.7, size = 3) {
  for (let i = 0; i < count; i += 1) {
    const a = game.rand() * Math.PI * 2;
    const v = speed * (0.3 + game.rand() * 0.9);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.55,
      life: life * (0.5 + game.rand() * 0.8), maxLife: life, color,
      size: size * (0.5 + game.rand()), gravity,
    });
  }
}

export function addRipple(game, x, y, strength = 1) {
  game.ripples.push({ x, y, r: 4, strength, life: 1.4 });
}

// ---- player actions -------------------------------------------------------

export function startNight(game) {
  game.phase = 'aim';
  game.phaseTime = 0;
  game.nightLeft = NIGHT_SECONDS;
  game.score = 0;
  game.coins = 0;
  game.combo = 0;
  game.bestCombo = 0;
  game.casts = 0;
  game.catches = [];
  game.dex = {};
  game.bobber = null;
  game.hooked = null;
  game.lastCatch = null;
  game.logOpen = false;
  say(game, 'Move to aim · hold to charge · release to cast. Slide the lantern glow over the water to draw fish in.', 5);
  emit(game, 'uiClick');
}

export function setAim(game, x, y) {
  game.aim.x = clamp(x, 380, 1230);
  game.aim.y = clamp(y, waterY(game) + 26, 668);
  if (game.phase === 'aim' || game.phase === 'wait') {
    // The lantern glow follows your aim: fish gather where the light pools.
    game.lanternX = lerp(game.lanternX, game.aim.x, 0.35);
  }
}

export function pressAction(game) {
  if (game.logOpen) { game.logOpen = false; emit(game, 'uiClick'); return; }
  switch (game.phase) {
    case 'title':
      startNight(game);
      break;
    case 'aim':
      game.phase = 'charge';
      game.phaseTime = 0;
      game.charge = 0;
      break;
    case 'wait':
      // Striking early scares the fish off.
      scareFish(game, 'Too soon — you scared it off!');
      break;
    case 'bite':
      hookFish(game);
      break;
    case 'reel':
      if (game.hooked) game.hooked.reeling = true;
      break;
    case 'caught':
      dismissCatch(game);
      break;
    case 'end':
      startNight(game);
      break;
    default:
      break;
  }
}

export function releaseAction(game) {
  if (game.phase === 'charge') castLine(game);
  if (game.phase === 'reel' && game.hooked) game.hooked.reeling = false;
}

export function toggleLog(game) {
  if (game.phase === 'title') return;
  game.logOpen = !game.logOpen;
  emit(game, 'uiClick');
}

function castLine(game) {
  const power = 0.35 + game.charge * 0.85; // under/over-cast around the aim point
  const from = { x: ROD_TIP.x, y: ROD_TIP.y };
  const target = {
    x: clamp(from.x + (game.aim.x - from.x) * power, 380, 1240),
    y: clamp(waterY(game) + 24 + (game.aim.y - waterY(game)) * power, waterY(game) + 22, 672),
  };
  game.castFrom = from;
  game.castTarget = target;
  game.castT = 0;
  game.bobber = { x: from.x, y: from.y, state: 'flying' };
  game.phase = 'cast';
  game.phaseTime = 0;
  game.casts += 1;
  emit(game, 'cast');
}

function landBobber(game) {
  const b = game.bobber;
  b.state = 'floating';
  b.x = game.castTarget.x;
  b.y = game.castTarget.y;
  addRipple(game, b.x, b.y, 1.2);
  burst(game, b.x, b.y, 16, '#cfe9ff', 90, 320, 0.55, 2.6);
  emit(game, 'splash');
  scheduleBite(game);
  game.phase = 'wait';
  game.phaseTime = 0;
}

// Bite timing: lantern glow proximity, tide/moon activity and depth all count.
function scheduleBite(game) {
  const glowDist = Math.abs(game.bobber.x - game.lanternX);
  const glowBonus = clamp(1 - glowDist / 520, 0, 1); // 1 = right in the light
  const activity = activityLevel(game);
  const base = 5.2 - glowBonus * 2.6;
  game.biteIn = clamp(base / activity, 1.1, 7) * (0.7 + game.rand() * 0.7);
  game.nibbleIn = game.biteIn * (0.35 + game.rand() * 0.3);
  game.pendingGlow = glowBonus;
}

// Species roll at the bite: rarity odds swell with moon, tide and lantern glow.
function rollSpecies(game) {
  const moon = 1 - Math.abs(moonPhase(game) - 0.5) * 2;
  const luck = 0.6 + moon * 0.9 + Math.max(0, tideLevel(game)) * 0.5 + (game.pendingGlow ?? 0) * 0.7;
  const weights = SPECIES.map((s) => {
    // Tuned from headless night simulations: legendaries should feel like
    // an event (roughly one night in three), not a first-cast default.
    const base = { common: 100, uncommon: 42, rare: 13, legendary: 1.7 }[s.rarity];
    const boost = s.rarity === 'common' ? 1 : Math.pow(luck, s.rarity === 'legendary' ? 2.2 : 1.4);
    return base * boost * (0.55 + s.glow * (game.pendingGlow ?? 0));
  });
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = game.rand() * total;
  for (let i = 0; i < SPECIES.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

function startBite(game) {
  const species = rollSpecies(game);
  const [lo, hi] = species.weightKg;
  const weightKg = lo + Math.pow(game.rand(), 1.6) * (hi - lo); // big ones are rare
  game.pendingCatch = { species, weightKg };
  game.phase = 'bite';
  game.phaseTime = 0;
  game.biteWindow = species.rarity === 'legendary' ? 0.75 : species.rarity === 'rare' ? 0.9 : 1.15;
  game.bobber.state = 'bitten';
  addRipple(game, game.bobber.x, game.bobber.y, 1.8);
  burst(game, game.bobber.x, game.bobber.y, 22, '#ffe9a8', 130, 300, 0.6, 3);
  say(game, 'Bite! Strike now!', 1.2);
  emit(game, 'bite');
}

function scareFish(game, text) {
  game.combo = 0;
  game.bobber = null;
  game.phase = 'aim';
  game.phaseTime = 0;
  say(game, text);
  emit(game, 'escape');
}

function hookFish(game) {
  const { species, weightKg } = game.pendingCatch;
  const sizeFactor = 0.7 + weightKg / species.weightKg[1];
  game.hooked = {
    species,
    weightKg,
    distance: 62 + game.rand() * 26,       // metres of line out, 0 = landed
    tension: 18,
    stamina: 100 * species.strength * sizeFactor,
    maxStamina: 100 * species.strength * sizeFactor,
    surge: 0,                               // seconds of surge left
    surgeIn: 1.4 + game.rand() * 1.8,
    reeling: false,
    fishX: game.bobber.x,
    fishY: game.bobber.y + 46,
    fightTime: 0,
  };
  game.phase = 'reel';
  game.phaseTime = 0;
  game.shake = 5;
  say(game, `Hooked a ${species.name}! Hold to reel — ease off when it surges!`, 3);
  emit(game, 'hook');
}

function landFish(game) {
  const h = game.hooked;
  const mult = comboMultiplier(game);
  const value = Math.round(h.species.value * h.weightKg * mult);
  const isNew = !game.dex[h.species.id];
  const entry = {
    speciesId: h.species.id, weightKg: h.weightKg, value,
    comboMult: mult, atNightSecond: Math.round(NIGHT_SECONDS - game.nightLeft),
  };
  game.catches.push(entry);
  const dexEntry = game.dex[h.species.id] ?? { count: 0, bestKg: 0 };
  dexEntry.count += 1;
  dexEntry.bestKg = Math.max(dexEntry.bestKg, h.weightKg);
  game.dex[h.species.id] = dexEntry;
  game.coins += value;
  game.score += value + Math.round(h.weightKg * 10);
  game.combo += 1;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.lastCatch = { ...entry, species: h.species, isNew };
  game.hooked = null;
  game.bobber = null;
  game.phase = 'caught';
  game.phaseTime = 0;
  const splashX = 470;
  burst(game, splashX, waterY(game) + 10, 42, '#ffe9a8', 190, 380, 0.9, 3.4);
  burst(game, splashX, waterY(game) + 10, 26, '#cfe9ff', 150, 340, 0.8, 2.8);
  addRipple(game, splashX, waterY(game) + 16, 2.2);
  emit(game, h.species.rarity === 'legendary' ? 'catchLegendary'
    : h.species.rarity === 'rare' ? 'catchRare' : 'catchCommon');
  emit(game, 'coin');
}

function dismissCatch(game) {
  game.lastCatch = null;
  game.phase = game.nightLeft > 0 ? 'aim' : 'end';
  game.phaseTime = 0;
  emit(game, 'uiClick');
}

function breakLine(game) {
  const name = game.hooked.species.name;
  game.hooked = null;
  game.bobber = null;
  game.combo = 0;
  game.phase = 'aim';
  game.phaseTime = 0;
  game.shake = 8;
  say(game, `Snap! The line broke — the ${name} is gone.`, 3);
  emit(game, 'lineBreak');
}

function endNight(game) {
  game.phase = 'end';
  game.phaseTime = 0;
  game.hooked = null;
  game.bobber = null;
  game.logOpen = false;
  emit(game, 'nightEnd');
}

// ---- per-frame update -----------------------------------------------------

export function update(game, dt) {
  game.time += dt;
  game.phaseTime += dt;
  if (game.messageTime > 0) game.messageTime -= dt;
  game.shake = Math.max(0, game.shake - dt * 26);

  updateAmbient(game, dt);
  updateParticles(game, dt);

  const playing = ['aim', 'charge', 'cast', 'wait', 'bite', 'reel', 'caught'].includes(game.phase);
  if (playing && !game.logOpen) {
    game.nightLeft -= dt;
    if (game.nightLeft <= 0) {
      game.nightLeft = 0;
      if (game.phase !== 'caught') { endNight(game); return; }
    }
  }

  switch (game.phase) {
    case 'charge':
      game.charge = clamp(game.charge + dt / 1.15, 0, 1);
      game.rodBend = lerp(game.rodBend, game.charge * 0.55, dt * 8);
      break;
    case 'cast': {
      game.castT += dt / 0.85;
      const t = clamp(game.castT, 0, 1);
      const arc = Math.sin(t * Math.PI) * 190;
      game.bobber.x = lerp(game.castFrom.x, game.castTarget.x, t);
      game.bobber.y = lerp(game.castFrom.y, game.castTarget.y, t) - arc;
      game.rodBend = lerp(game.rodBend, Math.sin(t * Math.PI) * 0.35, dt * 10);
      if (game.castT >= 1) landBobber(game);
      break;
    }
    case 'wait': {
      game.rodBend = lerp(game.rodBend, 0.06, dt * 4);
      game.biteIn -= dt;
      game.nibbleIn -= dt;
      if (game.nibbleIn <= 0 && game.biteIn > 0.45) {
        game.nibbleIn = 0.7 + game.rand() * 1.1;
        game.bobber.nibble = 0.28;
        addRipple(game, game.bobber.x, game.bobber.y, 0.55);
        emit(game, 'nibble');
      }
      if (game.bobber.nibble > 0) game.bobber.nibble -= dt;
      if (game.biteIn <= 0) startBite(game);
      break;
    }
    case 'bite':
      game.biteWindow -= dt;
      game.rodBend = lerp(game.rodBend, 0.3, dt * 10);
      if (game.biteWindow <= 0) scareFish(game, 'It slipped the hook… strike faster next time.');
      break;
    case 'reel':
      updateReel(game, dt);
      break;
    case 'caught':
      game.rodBend = lerp(game.rodBend, 0.12, dt * 4);
      if (game.phaseTime > 6) dismissCatch(game);
      break;
    default:
      game.rodBend = lerp(game.rodBend, 0.05, dt * 4);
      break;
  }
}

function updateReel(game, dt) {
  const h = game.hooked;
  if (!h) return;
  h.fightTime += dt;
  const strength = h.species.strength;

  // Surge cycle: telegraphed thrash where reeling is dangerous.
  if (h.surge > 0) {
    h.surge -= dt;
    h.tension += (h.reeling ? 46 : 13) * h.species.pull * dt;
    if (game.rand() < dt * 9) {
      burst(game, h.fishX, waterY(game) + 8, 7, '#dff2ff', 130, 360, 0.55, 2.6);
      addRipple(game, h.fishX, waterY(game) + 12, 1.1);
    }
  } else {
    h.surgeIn -= dt;
    if (h.surgeIn <= 0) {
      h.surge = 0.85 + game.rand() * 0.7;
      h.surgeIn = (1.7 + game.rand() * 1.9) / Math.max(0.5, strength);
      say(game, 'It surges — ease off!', 1.1);
      emit(game, 'surge');
    }
  }

  if (h.reeling) {
    const tired = 1 - h.stamina / h.maxStamina; // tired fish come in faster
    h.distance -= (13 + tired * 13) * dt;
    h.stamina = Math.max(0, h.stamina - 15 * dt);
    if (h.surge <= 0) h.tension += (15 * strength - 4) * dt;
    if (game.rand() < dt * 14) emit(game, 'reelTick');
  } else {
    h.tension -= 30 * dt;
    h.distance += (2.4 * strength + (h.surge > 0 ? 5.5 * h.species.pull : 0)) * dt;
    h.stamina = Math.min(h.maxStamina, h.stamina + 3.2 * dt);
  }
  h.tension = clamp(h.tension, 0, 112);
  h.distance = clamp(h.distance, 0, 110);
  game.rodBend = lerp(game.rodBend, 0.25 + h.tension / 130, dt * 9);

  // The fish is drawn where the line meets the water, nearer as you win.
  const targetX = lerp(452, game.castTarget.x, h.distance / 95);
  h.fishX = lerp(h.fishX, targetX + Math.sin(game.time * 3.1) * 16, dt * 3);
  h.fishY = waterY(game) + 30 + Math.sin(game.time * 4.3) * 12 + h.distance * 0.35;

  if (h.tension >= 100) { breakLine(game); return; }
  if (h.distance <= 0.5) landFish(game);
  else if (h.distance >= 109) {
    const name = h.species.name;
    game.hooked = null;
    game.bobber = null;
    game.combo = 0;
    game.phase = 'aim';
    game.phaseTime = 0;
    say(game, `The ${name} ran out all your line and escaped.`, 3);
    emit(game, 'escape');
  }
}

function updateAmbient(game, dt) {
  const wy = waterY(game);
  const attractX = game.bobber && game.bobber.state !== 'flying' ? game.bobber.x : game.lanternX;
  for (const fish of game.ambientFish) {
    fish.phase += dt * (2.2 + fish.speed * 0.05);
    const dx = attractX - fish.x;
    // Lantern light gathers the shoal: nearby fish turn toward the glow.
    if (Math.abs(dx) > 130 && Math.abs(dx) < 560 && game.rand() < dt * 0.35) {
      fish.dir = Math.sign(dx) || 1;
    }
    fish.x += fish.dir * fish.speed * dt * (0.7 + activityLevel(game) * 0.5);
    if (fish.x < 345) { fish.x = 345; fish.dir = 1; }
    if (fish.x > 1258) { fish.x = 1258; fish.dir = -1; }
    fish.y = wy + 34 + fish.depth * 205 + Math.sin(fish.phase * 0.7) * 7;
  }
  for (const fly of game.fireflies) {
    fly.phase += dt * fly.speed;
    fly.drift += dt * 0.24;
    fly.x += Math.cos(fly.drift) * 9 * dt;
    fly.y += Math.sin(fly.phase * 1.7) * 7 * dt;
    fly.x = clamp(fly.x, 24, 1256);
    fly.y = clamp(fly.y, 250, 560);
  }
  game.shootingIn -= dt;
  if (game.shootingIn <= 0 && !game.shootingStar) {
    game.shootingStar = {
      x: 200 + game.rand() * 800, y: 40 + game.rand() * 130,
      vx: 620 + game.rand() * 380, vy: 240 + game.rand() * 140, life: 0.85,
    };
    game.shootingIn = 9 + game.rand() * 16;
  }
  if (game.shootingStar) {
    const s = game.shootingStar;
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (s.life <= 0) game.shootingStar = null;
  }
}

function updateParticles(game, dt) {
  for (const p of game.particles) {
    p.life -= dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const r of game.ripples) {
    r.life -= dt;
    r.r += 46 * r.strength * dt;
  }
  game.ripples = game.ripples.filter((r) => r.life > 0);
}

// ---- screenshot scenes ------------------------------------------------------
// Each ?shot= scene drives the real rules into a representative state, so the
// screenshots are honest renders of the game, not mock-ups.

export function applyShot(game, shot) {
  startNight(game);
  game.events.length = 0;
  game.message = '';
  game.messageTime = 0;
  const giveCatch = (id, kg, mult = 1) => {
    const species = speciesById(id);
    const value = Math.round(species.value * kg * mult);
    game.catches.push({ speciesId: id, weightKg: kg, value, comboMult: mult, atNightSecond: 40 });
    const d = game.dex[id] ?? { count: 0, bestKg: 0 };
    d.count += 1; d.bestKg = Math.max(d.bestKg, kg);
    game.dex[id] = d;
    game.coins += value;
    game.score += value + Math.round(kg * 10);
    return value;
  };

  if (shot === 'start') {
    // Title over the live scene, bobber already out in the lantern glow
    // where the panel does not cover it: water, line and fish on the cover.
    game.phase = 'title';
    game.nightLeft = NIGHT_SECONDS;
    game.aim = { x: 1136, y: 612 };
    game.lanternX = 1136;
    game.bobber = { x: 1136, y: 612, state: 'floating' };
    game.castTarget = { x: 1136, y: 612 };
    addRipple(game, 1136, 612, 1.4);
    addRipple(game, 1136, 612, 0.8);
  } else if (shot === 'play') {
    giveCatch('moonstripe-carp', 2.1, 1);
    giveCatch('lantern-catfish', 1.7, 1.25);
    game.combo = 2;
    game.bestCombo = 2;
    game.nightLeft = 74;
    game.lanternX = 760;
    game.aim = { x: 760, y: 548 };
    game.castTarget = { x: 760, y: 548 };
    game.bobber = { x: 760, y: 548, state: 'bitten' };
    const species = speciesById('moonscale-bream');
    game.hooked = {
      species, weightKg: 3.4, distance: 38, tension: 68,
      stamina: 62, maxStamina: 150, surge: 0.6, surgeIn: 2,
      reeling: false, fishX: 612, fishY: waterY(game) + 44, fightTime: 6,
    };
    game.phase = 'reel';
    game.rodBend = 0.78;
    burst(game, 612, waterY(game) + 8, 30, '#dff2ff', 160, 360, 0.8, 3);
    addRipple(game, 612, waterY(game) + 14, 1.9);
    say(game, 'It surges — ease off!', 4);
  } else if (shot === 'catch') {
    giveCatch('pale-darter', 0.24, 1);
    giveCatch('ember-koi', 1.9, 1.25);
    giveCatch('glassfin-trout', 2.6, 1.5);
    game.combo = 4;
    game.bestCombo = 4;
    game.nightLeft = 52;
    game.lanternX = 700;
    const species = speciesById('comet-koi');
    const value = giveCatch('comet-koi', 3.85, 2);
    game.lastCatch = {
      species, speciesId: 'comet-koi', weightKg: 3.85, value,
      comboMult: 2, atNightSecond: 68, isNew: true,
    };
    game.phase = 'caught';
    burst(game, 470, waterY(game) + 10, 46, '#ffe9a8', 200, 380, 1.0, 3.6);
    addRipple(game, 470, waterY(game) + 16, 2.2);
  } else if (shot === 'log') {
    giveCatch('pale-darter', 0.24, 1);
    giveCatch('reedfin-perch', 0.62, 1.25);
    giveCatch('moonstripe-carp', 2.35, 1.5);
    giveCatch('lantern-catfish', 1.84, 1.75);
    giveCatch('ember-koi', 2.05, 2);
    giveCatch('moonscale-bream', 3.4, 2.25);
    giveCatch('jade-eel', 1.32, 2.5);
    giveCatch('comet-koi', 3.85, 2.75);
    game.combo = 8;
    game.bestCombo = 8;
    game.casts = 11;
    game.nightLeft = 0;
    game.phase = 'end';
    game.lanternX = 720;
  }
  game.events.length = 0;
  return game;
}
