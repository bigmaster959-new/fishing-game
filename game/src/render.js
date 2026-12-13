// Lantern Tide — all drawing. Canvas 2D, painterly night scene:
// gradient sky, moon glitter, lantern glow, silhouetted shoals, HUD and panels.

import { FISHER, LANTERN_POST, RARITY, ROD_TIP, SPECIES, VIEW, gradeFor, speciesById } from './config.js';
import { activityLevel, comboMultiplier, moonPhase, tideLevel, waterY } from './world.js';

const W = VIEW.width;
const H = VIEW.height;
const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawScene(ctx, game) {
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawSky(ctx, game);
  drawFarShore(ctx, game);
  drawWater(ctx, game);
  drawAmbientFish(ctx, game);
  drawLanternGlowOnWater(ctx, game);
  drawRipples(ctx, game);
  drawDockAndFisher(ctx, game);
  drawLineAndBobber(ctx, game);
  if (game.phase === 'reel' && game.hooked) drawHookedFish(ctx, game);
  drawParticles(ctx, game);
  drawFireflies(ctx, game);
  drawMist(ctx, game);
  ctx.restore();

  drawHud(ctx, game);
  if (game.phase === 'aim' || game.phase === 'charge') drawAimGuide(ctx, game);
  if (game.phase === 'charge') drawChargeBar(ctx, game);
  if (game.phase === 'bite') drawBitePrompt(ctx, game);
  if (game.phase === 'reel' && game.hooked) drawReelPanel(ctx, game);
  if (game.messageTime > 0 && game.phase !== 'title') drawMessage(ctx, game);
  if (game.phase === 'title') drawTitle(ctx, game);
  if (game.phase === 'caught' && game.lastCatch) drawCatchCard(ctx, game);
  if (game.logOpen) drawLogPanel(ctx, game, false);
  if (game.phase === 'end') drawLogPanel(ctx, game, true);
}

function drawSky(ctx, game) {
  const phase = moonPhase(game);
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_TOP(game));
  sky.addColorStop(0, '#0a1230');
  sky.addColorStop(0.45, '#16264f');
  sky.addColorStop(0.78, '#27436e');
  sky.addColorStop(1, '#3a5a80');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, WATER_TOP(game) + 2);

  // Stars, twinkling.
  for (const star of game.stars) {
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(game.time * 0.9 + star.tw));
    ctx.globalAlpha = tw * (1 - star.y / 520);
    ctx.fillStyle = '#eaf2ff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (game.shootingStar) {
    const s = game.shootingStar;
    const grad = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 0.16, s.y - s.vy * 0.16);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.16, s.y - s.vy * 0.16);
    ctx.stroke();
  }

  // Moon: low over the far shore (clear of the HUD), fattens toward
  // mid-night, then wanes.
  const moonX = 1064;
  const moonY = 216 - Math.sin(phase * Math.PI) * 30;
  const moonR = 42;
  const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 4.4);
  halo.addColorStop(0, 'rgba(220,232,255,0.34)');
  halo.addColorStop(1, 'rgba(220,232,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - moonR * 4.4, moonY - moonR * 4.4, moonR * 8.8, moonR * 8.8);
  ctx.fillStyle = '#f4f0dc';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();
  // Crescent shadow, clipped to the moon disc: fullest at mid-night.
  const fullness = 1 - Math.abs(phase - 0.5) * 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(24,42,84,0.92)';
  ctx.beginPath();
  // Shadow slides away as the moon fattens: crescent -> gibbous -> full.
  ctx.arc(moonX - moonR * (0.18 + fullness * 1.62), moonY - 5, moonR * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(190,196,180,0.5)';
  for (const [dx, dy, r] of [[14, -12, 7], [24, 10, 5], [4, 20, 4]]) {
    ctx.beginPath();
    ctx.arc(moonX + dx, moonY + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function WATER_TOP(game) {
  return waterY(game);
}

function drawFarShore(ctx, game) {
  const wy = waterY(game);
  // Layered ridges.
  const ridge = (baseY, amp, color, seedOff) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, wy + 4);
    for (let x = 0; x <= W; x += 32) {
      const y = baseY - Math.abs(Math.sin(x * 0.004 + seedOff)) * amp
        - Math.sin(x * 0.011 + seedOff * 2) * amp * 0.35;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, wy + 4);
    ctx.closePath();
    ctx.fill();
  };
  ridge(wy - 66, 92, '#1c2f52', 1.7);
  ridge(wy - 26, 58, '#14263f', 4.2);

  // Pine silhouettes along the far shore.
  ctx.fillStyle = '#0d1d30';
  for (let i = 0; i < 46; i += 1) {
    const x = 330 + i * 21 + Math.sin(i * 12.9898) * 7;
    const h = 34 + ((Math.sin(i * 78.233) * 0.5 + 0.5) * 40);
    const base = wy - 4 - Math.abs(Math.sin(x * 0.004 + 4.2)) * 26;
    ctx.beginPath();
    ctx.moveTo(x, base - h);
    ctx.lineTo(x - h * 0.24, base - h * 0.45);
    ctx.lineTo(x - h * 0.10, base - h * 0.45);
    ctx.lineTo(x - h * 0.30, base);
    ctx.lineTo(x + h * 0.30, base);
    ctx.lineTo(x + h * 0.10, base - h * 0.45);
    ctx.lineTo(x + h * 0.24, base - h * 0.45);
    ctx.closePath();
    ctx.fill();
  }
  // A few lit cabin windows far away.
  ctx.fillStyle = 'rgba(255,196,96,0.9)';
  for (const [x, y] of [[612, wy - 44], [886, wy - 58], [1148, wy - 40]]) {
    ctx.fillRect(x, y, 5, 7);
  }
}

function drawWater(ctx, game) {
  const wy = waterY(game);
  const grad = ctx.createLinearGradient(0, wy, 0, H);
  grad.addColorStop(0, '#1d4066');
  grad.addColorStop(0.25, '#16324f');
  grad.addColorStop(0.65, '#0f2742');
  grad.addColorStop(1, '#0a1d33');
  ctx.fillStyle = grad;
  ctx.fillRect(0, wy, W, H - wy);

  // Moon glitter path.
  const moonX = 1064;
  for (let i = 0; i < 90; i += 1) {
    const t = i / 90;
    const y = wy + 6 + t * (H - wy - 18);
    const spread = 26 + t * 150;
    const wob = Math.sin(game.time * 1.7 + i * 2.39) * spread * 0.55;
    const len = 14 + ((Math.sin(i * 17.13) * 0.5 + 0.5) * 46) * (0.4 + t);
    ctx.globalAlpha = 0.20 * (1 - t * 0.55);
    ctx.fillStyle = '#dfeaff';
    rr(ctx, moonX + wob - len / 2, y, len, 2.2, 1.1);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Drifting wave strokes.
  ctx.lineCap = 'round';
  for (let row = 0; row < 9; row += 1) {
    const y = wy + 18 + row * 27;
    ctx.strokeStyle = `rgba(150,196,232,${0.16 - row * 0.012})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 320; x <= W; x += 26) {
      const yy = y + Math.sin(x * 0.02 + game.time * (1.1 + row * 0.12) + row * 1.7) * 2.6;
      if (x === 320) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Surface line.
  ctx.fillStyle = 'rgba(190,222,250,0.35)';
  ctx.fillRect(0, wy - 1, W, 2);
}

function drawLanternGlowOnWater(ctx, game) {
  const wy = waterY(game);
  const x = game.lanternX;
  const flicker = 0.92 + Math.sin(game.time * 7.3) * 0.04 + Math.sin(game.time * 13.7) * 0.04;
  const glow = ctx.createRadialGradient(x, wy + 66, 8, x, wy + 66, 300 * flicker);
  glow.addColorStop(0, 'rgba(255,196,96,0.34)');
  glow.addColorStop(0.45, 'rgba(255,170,80,0.16)');
  glow.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.save();
  ctx.translate(x, wy + 66);
  ctx.scale(1, 0.42);
  ctx.translate(-x, -(wy + 66));
  ctx.fillStyle = glow;
  ctx.fillRect(x - 320, wy + 66 - 320, 640, 640);
  ctx.restore();
  // Sparkles inside the light pool.
  ctx.fillStyle = 'rgba(255,222,150,0.75)';
  for (let i = 0; i < 26; i += 1) {
    const sx = x + Math.sin(i * 41.7 + game.time * 0.9) * 190;
    const sy = wy + 26 + ((i * 53) % 150) + Math.sin(game.time * 2 + i) * 3;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(game.time * 2.4 + i * 1.9));
    ctx.fillRect(sx, sy, 7, 1.8);
  }
  ctx.globalAlpha = 1;
}

// One fish, drawn facing +x, centred on origin. Used for shoals, the hooked
// fish and the catch showcase (colours come from the species catalogue).
export function drawFishShape(ctx, species, len, opts = {}) {
  const { silhouette = false, tailPhase = 0, alpha = 1 } = opts;
  const h = len * 0.34;
  const wag = Math.sin(tailPhase) * len * 0.10;
  ctx.save();
  ctx.globalAlpha = alpha;
  const body = silhouette ? 'rgba(8,24,42,0.72)' : species.body;
  const belly = silhouette ? 'rgba(8,24,42,0.72)' : species.belly;
  const fin = silhouette ? 'rgba(8,24,42,0.72)' : species.fin;

  // Tail fin: a modest fork, wagging with the swim cycle.
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.38, 0);
  ctx.quadraticCurveTo(-len * 0.52, -h * 0.42 + wag, -len * 0.60, -h * 0.62 + wag);
  ctx.quadraticCurveTo(-len * 0.50, wag * 0.55, -len * 0.60, h * 0.62 + wag);
  ctx.quadraticCurveTo(-len * 0.52, h * 0.42 + wag, -len * 0.38, 0);
  ctx.fill();
  // Body.
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, body);
  grad.addColorStop(0.72, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.28, -h * 0.62, -len * 0.08, -h * 0.5);
  ctx.quadraticCurveTo(-len * 0.36, -h * 0.34, -len * 0.44, 0);
  ctx.quadraticCurveTo(-len * 0.36, h * 0.34, -len * 0.08, h * 0.5);
  ctx.quadraticCurveTo(len * 0.28, h * 0.62, len * 0.5, 0);
  ctx.fill();
  if (!silhouette) {
    // Stripe / speckles.
    ctx.fillStyle = species.stripe;
    ctx.globalAlpha = alpha * 0.75;
    ctx.beginPath();
    ctx.ellipse(-len * 0.02, -h * 0.08, len * 0.30, h * 0.13, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
    // Dorsal + pectoral fins.
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.moveTo(-len * 0.22, -h * 0.42);
    ctx.quadraticCurveTo(-len * 0.02, -h * 0.95, len * 0.16, -h * 0.46);
    ctx.quadraticCurveTo(-len * 0.04, -h * 0.34, -len * 0.22, -h * 0.42);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(len * 0.14, h * 0.28, len * 0.13, h * 0.16, 0.7, 0, Math.PI * 2);
    ctx.fill();
    // Gill + eye.
    ctx.strokeStyle = 'rgba(20,30,45,0.35)';
    ctx.lineWidth = Math.max(1, len * 0.012);
    ctx.beginPath();
    ctx.arc(len * 0.26, 0, h * 0.34, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = '#10151f';
    ctx.beginPath();
    ctx.arc(len * 0.36, -h * 0.14, Math.max(1.6, len * 0.028), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(len * 0.37, -h * 0.17, Math.max(0.7, len * 0.010), 0, Math.PI * 2);
    ctx.fill();
    // Catfish whiskers / eel length are flavour: whiskers for the catfish.
    if (species.id === 'lantern-catfish') {
      ctx.strokeStyle = 'rgba(255,215,106,0.85)';
      ctx.lineWidth = 1.6;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.48, h * 0.05);
        ctx.quadraticCurveTo(len * 0.66, h * 0.3 * s, len * 0.78, h * 0.55 * s + wag * 0.4);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawAmbientFish(ctx, game) {
  for (const fish of game.ambientFish) {
    const species = speciesById(fish.speciesId);
    ctx.save();
    ctx.translate(fish.x, fish.y ?? waterY(game) + 90);
    ctx.scale(fish.dir, 1);
    const nearGlow = Math.abs(fish.x - game.lanternX) < 240;
    drawFishShape(ctx, species, 54 * fish.size * species.size, {
      silhouette: !nearGlow, tailPhase: fish.phase, alpha: nearGlow ? 0.92 : 0.8,
    });
    ctx.restore();
  }
}

function drawRipples(ctx, game) {
  for (const r of game.ripples) {
    ctx.strokeStyle = `rgba(205,232,255,${0.5 * Math.min(1, r.life)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.30, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(205,232,255,${0.28 * Math.min(1, r.life)})`;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r * 0.62, r.r * 0.19, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawDockAndFisher(ctx, game) {
  const wy = waterY(game);
  const deckY = 438;
  // Posts going into the water.
  ctx.fillStyle = '#2a1d16';
  for (const x of [36, 128, 222, 300]) ctx.fillRect(x, deckY, 16, wy - deckY + 120);
  // Planks.
  for (let i = 0; i < 9; i += 1) {
    const x = 8 + i * 36;
    ctx.fillStyle = i % 2 ? '#4a3423' : '#543c28';
    rr(ctx, x, deckY - 12, 33, 14, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,210,160,0.10)';
    ctx.fillRect(x + 2, deckY - 12, 29, 3);
  }
  ctx.fillStyle = '#38271a';
  ctx.fillRect(0, deckY + 2, 330, 10);
  // Bucket + spare lantern on the dock.
  ctx.fillStyle = '#5d6b7a';
  ctx.beginPath();
  ctx.moveTo(96, deckY - 12);
  ctx.lineTo(128, deckY - 12);
  ctx.lineTo(123, deckY - 40);
  ctx.lineTo(101, deckY - 40);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7e8fa1';
  ctx.fillRect(99, deckY - 44, 26, 5);

  // Lantern post with the hanging lantern (the light source of the game).
  const post = LANTERN_POST;
  ctx.strokeStyle = '#2e2018';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(post.x, deckY - 8);
  ctx.lineTo(post.x, post.topY);
  ctx.quadraticCurveTo(post.x + 4, post.topY - 26, post.x + 44, post.topY - 30);
  ctx.stroke();
  const sway = Math.sin(game.time * 1.3) * 5;
  const lx = post.x + 46 + sway;
  const ly = post.topY + 6;
  ctx.strokeStyle = '#1c1410';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(post.x + 44, post.topY - 30);
  ctx.lineTo(lx, ly - 20);
  ctx.stroke();
  const flicker = 0.9 + Math.sin(game.time * 9.1) * 0.06 + Math.sin(game.time * 15.3) * 0.04;
  const halo = ctx.createRadialGradient(lx, ly, 4, lx, ly, 150 * flicker);
  halo.addColorStop(0, 'rgba(255,205,110,0.55)');
  halo.addColorStop(0.4, 'rgba(255,180,90,0.20)');
  halo.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(lx - 160, ly - 160, 320, 320);
  // Lantern body.
  ctx.fillStyle = '#3a2a1a';
  rr(ctx, lx - 13, ly - 22, 26, 7, 3); ctx.fill();
  rr(ctx, lx - 13, ly + 15, 26, 7, 3); ctx.fill();
  const glass = ctx.createRadialGradient(lx, ly, 1, lx, ly, 17);
  glass.addColorStop(0, '#fff6d8');
  glass.addColorStop(0.55, '#ffcf7a');
  glass.addColorStop(1, '#e08a3c');
  ctx.fillStyle = glass;
  rr(ctx, lx - 11, ly - 16, 22, 32, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(58,42,26,0.85)';
  ctx.lineWidth = 2;
  for (const dx of [-11, 0, 11]) {
    ctx.beginPath();
    ctx.moveTo(lx + dx, ly - 16);
    ctx.lineTo(lx + dx, ly + 16);
    ctx.stroke();
  }

  drawFisher(ctx, game, deckY);
}

function drawFisher(ctx, game, deckY) {
  const x = FISHER.x;
  const feet = deckY - 12;
  const bob = Math.sin(game.time * 1.6) * 1.6;
  const lean = game.rodBend * 10;
  ctx.save();
  ctx.translate(x, feet + bob * 0.4);
  // Legs + boots.
  ctx.fillStyle = '#22304a';
  rr(ctx, -13, -62, 12, 62, 5); ctx.fill();
  rr(ctx, 4, -62, 12, 62, 5); ctx.fill();
  ctx.fillStyle = '#17120e';
  rr(ctx, -16, -9, 20, 9, 3); ctx.fill();
  rr(ctx, 2, -9, 22, 9, 3); ctx.fill();
  // Coat (deep teal with a warm scarf).
  const coat = ctx.createLinearGradient(0, -150, 0, -55);
  coat.addColorStop(0, '#2b5a63');
  coat.addColorStop(1, '#1d4049');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-20, -56);
  ctx.quadraticCurveTo(-24, -118, -13 + lean * 0.4, -140);
  ctx.quadraticCurveTo(2 + lean * 0.6, -152, 18 + lean * 0.5, -138);
  ctx.quadraticCurveTo(26, -100, 21, -56);
  ctx.quadraticCurveTo(0, -48, -20, -56);
  ctx.fill();
  ctx.fillStyle = '#d86a4a';
  rr(ctx, -12 + lean * 0.45, -146, 30, 11, 5);
  ctx.fill();
  rr(ctx, 8 + lean * 0.45, -138, 9, 26, 4);
  ctx.fill();
  // Head + wide-brim hat.
  ctx.fillStyle = '#e8b58e';
  ctx.beginPath();
  ctx.arc(4 + lean * 0.55, -160, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#31435f';
  ctx.beginPath();
  ctx.ellipse(4 + lean * 0.55, -168, 27, 7, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(4 + lean * 0.55, -170, 15, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#d86a4a';
  ctx.fillRect(-11 + lean * 0.55, -172, 30, 5);
  // Arms reaching to the rod grip.
  ctx.strokeStyle = '#24505a';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10 + lean * 0.5, -128);
  ctx.quadraticCurveTo(38, -116, 56, -104 - game.rodBend * 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6 + lean * 0.5, -112);
  ctx.quadraticCurveTo(30, -100, 44, -92 - game.rodBend * 6);
  ctx.stroke();
  ctx.fillStyle = '#e8b58e';
  ctx.beginPath(); ctx.arc(57, -104 - game.rodBend * 8, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(45, -92 - game.rodBend * 6, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Rod: quadratic bend from grip to tip, bend grows with tension/charge.
  const grip = { x: x + 34, y: feet - 96 - game.rodBend * 6 };
  const tip = rodTip(game);
  const mid = {
    x: (grip.x + tip.x) / 2 + 26,
    y: (grip.y + tip.y) / 2 - 34 + game.rodBend * 46,
  };
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(grip.x - 26, grip.y + 14);
  ctx.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,220,190,0.75)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(grip.x - 26, grip.y + 13);
  ctx.quadraticCurveTo(mid.x, mid.y - 1.5, tip.x, tip.y - 1);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = '#8a97a8';
  ctx.beginPath();
  ctx.arc(grip.x + 2, grip.y + 8, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4c5a6a';
  ctx.beginPath();
  ctx.arc(grip.x + 2, grip.y + 8, 3.4, 0, Math.PI * 2);
  ctx.fill();
}

export function rodTip(game) {
  // The tip dips under load but the rod keeps its upward cast angle.
  return {
    x: ROD_TIP.x - game.rodBend * 22,
    y: ROD_TIP.y + game.rodBend * 34,
  };
}

function lineEnd(game) {
  if (game.phase === 'reel' && game.hooked) return { x: game.hooked.fishX, y: waterY(game) + 6 };
  if (game.bobber) return { x: game.bobber.x, y: game.bobber.y };
  return null;
}

function drawLineAndBobber(ctx, game) {
  const end = lineEnd(game);
  if (!end) return;
  const tip = rodTip(game);
  const sag = game.phase === 'reel' ? 6 : 42;
  const mid = { x: (tip.x + end.x) / 2, y: Math.max(tip.y, end.y) + sag - Math.abs(end.x - tip.x) * 0.04 };
  ctx.strokeStyle = game.phase === 'reel' && game.hooked && game.hooked.tension > 78
    ? 'rgba(255,150,130,0.95)' : 'rgba(230,240,255,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(mid.x, mid.y, end.x, end.y);
  ctx.stroke();

  if (game.bobber && game.phase !== 'reel') {
    const b = game.bobber;
    let dip = 0;
    if (b.state === 'bitten') dip = 9 + Math.sin(game.time * 22) * 2.5;
    else if (b.nibble > 0) dip = 4.5;
    else if (b.state === 'floating') dip = Math.sin(game.time * 2.6 + b.x * 0.01) * 2.2;
    const y = b.y + dip;
    // Reflection smudge.
    ctx.fillStyle = 'rgba(255,120,90,0.20)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 9, 11, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4f1e6';
    ctx.beginPath();
    ctx.arc(b.x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0483a';
    ctx.beginPath();
    ctx.arc(b.x, y, 8, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#f4f1e6';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(b.x, y - 7);
    ctx.lineTo(b.x + 2, y - 17);
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(b.x + 2, y - 18, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHookedFish(ctx, game) {
  const h = game.hooked;
  const wy = waterY(game);
  const leap = h.surge > 0 ? Math.sin((0.85 - Math.min(h.surge, 0.85)) / 0.85 * Math.PI) * 34 : 0;
  ctx.save();
  ctx.translate(h.fishX, wy + 26 - leap);
  ctx.rotate(Math.sin(game.time * 5.2) * 0.16 - leap * 0.006);
  ctx.scale(-1, 1); // facing the dock, fighting the line
  drawFishShape(ctx, h.species, 92 * h.species.size, { tailPhase: game.time * 13 });
  ctx.restore();
  if (h.surge > 0) {
    text(ctx, 'SURGE!', h.fishX, wy - 44, 21, '#ffb59a', 'center', 800);
  }
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFireflies(ctx, game) {
  for (const fly of game.fireflies) {
    const glow = 0.25 + 0.75 * Math.max(0, Math.sin(fly.phase * 2.1));
    ctx.globalAlpha = glow * 0.85;
    const halo = ctx.createRadialGradient(fly.x, fly.y, 0, fly.x, fly.y, 13);
    halo.addColorStop(0, 'rgba(255,240,160,0.85)');
    halo.addColorStop(1, 'rgba(255,240,160,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(fly.x - 13, fly.y - 13, 26, 26);
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(fly.x, fly.y, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMist(ctx, game) {
  const wy = waterY(game);
  for (let i = 0; i < 4; i += 1) {
    const y = wy - 26 + i * 30;
    const off = Math.sin(game.time * 0.11 + i * 2.2) * 90;
    const grad = ctx.createLinearGradient(0, y - 16, 0, y + 16);
    grad.addColorStop(0, 'rgba(190,214,240,0)');
    grad.addColorStop(0.5, `rgba(190,214,240,${0.10 - i * 0.018})`);
    grad.addColorStop(1, 'rgba(190,214,240,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-120 + off, y - 16, W + 240, 32);
  }
}

// ---- HUD and panels ---------------------------------------------------------

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(10,20,38,${alpha})`;
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,196,240,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawHud(ctx, game) {
  if (game.phase === 'title' || game.phase === 'end' || game.logOpen) return;
  panel(ctx, 18, 16, 470, 58);
  const mins = Math.floor(game.nightLeft / 60);
  const secs = Math.floor(game.nightLeft % 60);
  text(ctx, `🌙 ${mins}:${String(secs).padStart(2, '0')}`, 38, 46, 25, game.nightLeft < 15 ? '#ff9d8a' : '#eaf2ff', 'left', 800);
  text(ctx, `🪙 ${game.coins}`, 168, 46, 25, '#ffd76a', 'left', 800);
  text(ctx, `🐟 ${game.catches.length}`, 292, 46, 25, '#bfe6d8', 'left', 800);
  if (game.combo >= 2) {
    text(ctx, `COMBO ×${comboMultiplier(game).toFixed(2).replace(/0$/, '')}`, 388, 46, 19, '#ffb59a', 'left', 800);
  }

  // Tide + moon + activity readout, top right.
  panel(ctx, W - 352, 16, 334, 58);
  const tide = tideLevel(game);
  const tideLabel = tide > 0.45 ? 'High tide' : tide < -0.45 ? 'Low tide' : tide > 0 ? 'Tide rising' : 'Tide falling';
  const moon = 1 - Math.abs(moonPhase(game) - 0.5) * 2;
  const moonLabel = moon > 0.8 ? 'Full moon' : moon > 0.45 ? 'Gibbous moon' : 'Crescent moon';
  text(ctx, `🌊 ${tideLabel}`, W - 332, 36, 17, '#a8d4f5', 'left', 700);
  text(ctx, `${moonLabel} · fish ${activityLevel(game) > 1.05 ? 'very active' : activityLevel(game) > 0.75 ? 'active' : 'sleepy'}`, W - 332, 60, 15, '#c9d9ee', 'left', 600);

  // Buttons (click targets are mirrored in main.js).
  drawButton(ctx, W - 352, 86, 158, 40, '📖 Log & Dex (L)');
  drawButton(ctx, W - 182, 86, 164, 40, '🔊 Sound (M)');
}

export const BUTTONS = {
  log: { x: W - 352, y: 86, w: 158, h: 40 },
  sound: { x: W - 182, y: 86, w: 164, h: 40 },
};

function drawButton(ctx, x, y, w, h, label) {
  ctx.fillStyle = 'rgba(16,32,56,0.82)';
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,196,240,0.45)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, 16, '#eaf2ff', 'center', 700);
}

function drawAimGuide(ctx, game) {
  const tip = rodTip(game);
  ctx.save();
  ctx.setLineDash([5, 9]);
  ctx.strokeStyle = 'rgba(255,224,160,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + game.aim.x) / 2, Math.min(tip.y, game.aim.y) - 150, game.aim.x, game.aim.y);
  ctx.stroke();
  ctx.restore();
  const pulse = 1 + Math.sin(game.time * 4) * 0.12;
  ctx.strokeStyle = 'rgba(255,215,106,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(game.aim.x, game.aim.y, 26 * pulse, 9 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,215,106,0.9)';
  ctx.beginPath();
  ctx.arc(game.aim.x, game.aim.y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'lantern light draws fish — cast into the glow', game.aim.x, game.aim.y + 30, 14, 'rgba(255,232,190,0.85)', 'center', 600);
}

function drawChargeBar(ctx, game) {
  const x = W / 2 - 190;
  const y = H - 64;
  panel(ctx, x - 16, y - 30, 412, 66, 0.85);
  text(ctx, 'CAST POWER', x, y - 12, 14, '#c9d9ee', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  rr(ctx, x, y + 2, 380, 16, 8);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + 380, 0);
  grad.addColorStop(0, '#7ec8f7');
  grad.addColorStop(0.62, '#ffd76a');
  grad.addColorStop(1, '#ff8a5c');
  ctx.fillStyle = grad;
  rr(ctx, x, y + 2, 380 * game.charge, 16, 8);
  ctx.fill();
  // Sweet spot marker.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + 380 * 0.65 - 1.5, y - 2, 3, 24);
}

function drawBitePrompt(ctx, game) {
  const b = game.bobber;
  const bounce = Math.abs(Math.sin(game.time * 10)) * 10;
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(b.x, b.y - 74 - bounce, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a86f14';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, '!', b.x, b.y - 73 - bounce, 34, '#5c3d05', 'center', 900);
  text(ctx, 'STRIKE! Click / Space', b.x, b.y - 112 - bounce, 20, '#ffe9a8', 'center', 800);
}

function drawReelPanel(ctx, game) {
  const h = game.hooked;
  const x = W / 2 - 260;
  const y = H - 118;
  panel(ctx, x, y, 520, 98, 0.86);
  text(ctx, `${h.species.name} · ${h.weightKg.toFixed(2)} kg`, x + 22, y + 24, 19, '#eaf2ff', 'left', 800);
  text(ctx, h.surge > 0 ? 'SURGE — RELEASE!' : h.reeling ? 'Reeling…' : 'Hold to reel', x + 498, y + 24, 17,
    h.surge > 0 ? '#ff9d8a' : '#bfe6d8', 'right', 800);
  // Tension bar with danger zone.
  text(ctx, 'TENSION', x + 22, y + 52, 13, '#c9d9ee', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  rr(ctx, x + 108, y + 44, 390, 15, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,90,70,0.45)';
  rr(ctx, x + 108 + 390 * 0.78, y + 44, 390 * 0.22, 15, 7);
  ctx.fill();
  const tGrad = ctx.createLinearGradient(x + 108, 0, x + 498, 0);
  tGrad.addColorStop(0, '#7ec8f7');
  tGrad.addColorStop(0.6, '#ffd76a');
  tGrad.addColorStop(1, '#ff5a46');
  ctx.fillStyle = tGrad;
  rr(ctx, x + 108, y + 44, 390 * Math.min(1, h.tension / 100), 15, 7);
  ctx.fill();
  // Distance bar.
  text(ctx, 'LINE OUT', x + 22, y + 80, 13, '#c9d9ee', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  rr(ctx, x + 108, y + 72, 390, 15, 7);
  ctx.fill();
  ctx.fillStyle = '#8fd8b8';
  rr(ctx, x + 108, y + 72, 390 * (1 - h.distance / 110), 15, 7);
  ctx.fill();
  text(ctx, `${Math.max(0, h.distance).toFixed(0)} m`, x + 498, y + 80, 14, '#eaf2ff', 'right', 700);
}

function drawMessage(ctx, game) {
  ctx.font = `700 19px ${FONT}`;
  const w = Math.min(W - 120, ctx.measureText(game.message).width + 52);
  panel(ctx, W / 2 - w / 2, 92, w, 44, 0.82);
  text(ctx, game.message, W / 2, 115, 19, '#f2f7ff', 'center', 700);
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(6,12,28,0.34)';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2 + 90;
  text(ctx, '🏮', cx, 118, 44, '#ffd76a', 'center');
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,90,0.65)';
  ctx.shadowBlur = 26;
  text(ctx, 'LANTERN TIDE', cx, 182, 74, '#fff3d6', 'center', 900);
  ctx.restore();
  text(ctx, '提 灯 夜 钓 · one lantern, one lake, one night', cx, 232, 21, '#cfe2f7', 'center', 600);

  panel(ctx, cx - 330, 268, 660, 196, 0.80);
  const lines = [
    '🎯  Move to aim — the lantern glow follows and gathers fish.',
    '🎣  Hold to charge, release to cast into the light.',
    '❗  When the bobber plunges, strike fast to hook the fish.',
    '🧵  Hold to reel; release during surges or the line snaps.',
    '🌊  Tide and moon change the lake: rare fish love a full moon.',
    '📖  Fill the dex, chain combos, and beat the dawn in 120 s.',
  ];
  lines.forEach((line, i) => text(ctx, line, cx - 300, 298 + i * 27, 18, '#e6f0fd', 'left', 600));

  const pulse = 1 + Math.sin(game.time * 3.4) * 0.03;
  ctx.save();
  ctx.translate(cx, 540);
  ctx.scale(pulse, pulse);
  const grad = ctx.createLinearGradient(-150, 0, 150, 0);
  grad.addColorStop(0, '#e08a3c');
  grad.addColorStop(1, '#f2b04c');
  ctx.fillStyle = grad;
  rr(ctx, -150, -30, 300, 60, 16);
  ctx.fill();
  text(ctx, '▶  Start the night', 0, 2, 25, '#3d2405', 'center', 900);
  ctx.restore();
  text(ctx, 'Mouse / touch / Space · L = log & dex · M = sound', cx, 600, 16, 'rgba(220,235,255,0.85)', 'center', 600);
}

function starsRow(ctx, x, y, count, color) {
  text(ctx, '★'.repeat(count) + '☆'.repeat(4 - count), x, y, 20, color, 'center', 800);
}

function drawCatchCard(ctx, game) {
  const c = game.lastCatch;
  const rarity = RARITY[c.species.rarity];
  const cx = W / 2 + 60;
  const cy = 330;
  const pop = Math.min(1, game.phaseTime / 0.35);
  const scale = 0.85 + 0.15 * (1 - Math.pow(1 - pop, 3));
  ctx.fillStyle = 'rgba(6,12,28,0.38)';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  panel(ctx, -300, -196, 600, 392, 0.92);
  ctx.strokeStyle = rarity.color;
  ctx.lineWidth = 2.6;
  rr(ctx, -300, -196, 600, 392, 14);
  ctx.stroke();
  text(ctx, c.isNew ? '✨ NEW SPECIES! ✨' : 'Caught!', 0, -158, 24, rarity.color, 'center', 900);
  // Spotlight + leaping fish.
  const spot = ctx.createRadialGradient(0, -40, 6, 0, -40, 190);
  spot.addColorStop(0, 'rgba(255,220,150,0.35)');
  spot.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = spot;
  ctx.fillRect(-210, -190, 420, 300);
  ctx.save();
  ctx.translate(0, -56 + Math.sin(game.time * 2.6) * 7);
  ctx.rotate(-0.10 + Math.sin(game.time * 2.6) * 0.05);
  drawFishShape(ctx, c.species, 290 * Math.min(1.25, c.species.size), { tailPhase: game.time * 9 });
  ctx.restore();
  text(ctx, c.species.name, 0, 56, 36, '#ffffff', 'center', 900);
  starsRow(ctx, 0, 86, rarity.stars, rarity.color);
  text(ctx, `${rarity.label} · ${c.weightKg.toFixed(2)} kg`, 0, 116, 20, '#cfe2f7', 'center', 700);
  text(ctx, `+${c.value} coins${c.comboMult > 1 ? `  (combo ×${c.comboMult.toFixed(2).replace(/0$/, '')})` : ''}`, 0, 148, 23, '#ffd76a', 'center', 900);
  text(ctx, c.species.blurb, 0, 178, 15, 'rgba(220,235,255,0.8)', 'center', 500);
  ctx.restore();
  text(ctx, 'Click / Space to keep fishing', cx, cy + 238, 17, 'rgba(230,242,255,0.9)', 'center', 700);
}

function drawLogPanel(ctx, game, isEnd) {
  ctx.fillStyle = 'rgba(6,12,28,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = 130;
  const y = 58;
  const w = W - 260;
  const h = H - 116;
  panel(ctx, x, y, w, h, 0.94);

  if (isEnd) {
    const g = gradeFor(game.score);
    text(ctx, '🌅 Dawn breaks — the night is over', W / 2, y + 42, 32, '#fff3d6', 'center', 900);
    text(ctx, `Grade ${g.grade} · ${g.title}`, W / 2, y + 82, 22, '#ffd76a', 'center', 800);
    text(ctx, `Score ${game.score} · 🪙 ${game.coins} coins · 🐟 ${game.catches.length} fish · best combo ×${(1 + Math.min(game.bestCombo, 8) * 0.25).toFixed(2).replace(/0$/, '')} · ${game.casts} casts`,
      W / 2, y + 112, 18, '#e6f0fd', 'center', 700);
  } else {
    text(ctx, '📖 Catch Log & Fish Dex', W / 2, y + 42, 30, '#fff3d6', 'center', 900);
    text(ctx, `🪙 ${game.coins} coins · 🐟 ${game.catches.length} fish · score ${game.score} · dex ${Object.keys(game.dex).length}/${SPECIES.length}`,
      W / 2, y + 78, 18, '#e6f0fd', 'center', 700);
  }

  // Left: tonight's log (most recent last, scroll-free: show up to 12).
  const logX = x + 36;
  const topY = y + (isEnd ? 148 : 116);
  text(ctx, "TONIGHT'S LOG", logX, topY, 16, '#9fc3ea', 'left', 900);
  const rows = game.catches.slice(-12);
  if (rows.length === 0) {
    text(ctx, 'Nothing yet — the fish are waiting…', logX, topY + 36, 17, '#c9d9ee', 'left', 600);
  }
  rows.forEach((entry, i) => {
    const species = speciesById(entry.speciesId);
    const ry = topY + 34 + i * 30;
    ctx.save();
    ctx.translate(logX + 36, ry);
    drawFishShape(ctx, species, 54, { tailPhase: game.time * 6 + i });
    ctx.restore();
    text(ctx, species.name, logX + 82, ry, 17, '#ffffff', 'left', 700);
    text(ctx, `${entry.weightKg.toFixed(2)} kg`, logX + 300, ry, 16, '#c9d9ee', 'right', 600);
    text(ctx, `+${entry.value} 🪙`, logX + 396, ry, 16, '#ffd76a', 'right', 800);
  });
  const totalValue = game.catches.reduce((sum, c) => sum + c.value, 0);
  text(ctx, `Total value of the night: ${totalValue} coins`, logX, topY + 34 + 12 * 30 + 12, 17, '#ffe9a8', 'left', 800);

  // Right: dex grid, silhouettes for the undiscovered.
  const dexX = x + w - 452;
  text(ctx, `FISH DEX  ${Object.keys(game.dex).length}/${SPECIES.length}`, dexX, topY, 16, '#9fc3ea', 'left', 900);
  SPECIES.forEach((species, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const cellX = dexX + col * 150;
    const cellY = topY + 26 + row * 96;
    const found = game.dex[species.id];
    ctx.fillStyle = found ? 'rgba(38,64,102,0.75)' : 'rgba(20,32,54,0.75)';
    rr(ctx, cellX, cellY, 140, 86, 10);
    ctx.fill();
    ctx.strokeStyle = found ? RARITY[species.rarity].color : 'rgba(140,170,210,0.3)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.save();
    ctx.translate(cellX + 72, cellY + 30);
    drawFishShape(ctx, species, 80, { silhouette: !found, tailPhase: game.time * 5 + i * 1.3, alpha: found ? 1 : 0.55 });
    ctx.restore();
    text(ctx, found ? species.name : '???', cellX + 70, cellY + 58, 13.5, found ? '#ffffff' : '#7e97b5', 'center', 700);
    text(ctx, found ? `×${found.count} · best ${found.bestKg.toFixed(2)} kg` : RARITY[species.rarity].label,
      cellX + 70, cellY + 76, 12, found ? '#ffd76a' : '#7e97b5', 'center', 600);
  });

  text(ctx, isEnd ? 'Click / Space to fish another night' : 'L / Esc / click to close',
    W / 2, y + h - 26, 17, 'rgba(230,242,255,0.9)', 'center', 700);
}
