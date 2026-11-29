// world.js — the game state: bodies, particles, score, tools, the challenge
// tower and the scoring zone. It owns one fixed step of the simulation and
// every way the player (or a screenshot autopilot) changes the world.
import { CHALLENGE, LAYOUT, MATERIALS, PARTS, VIEW, WORLD } from './config.js';
import { bodySpeed, collideBounds, collidePair, createBody, integrateBody, resetBodyIds } from './physics.js';
import { createRng } from './random.js';

// The ground line sits just above the toolbar so resting bodies stay visible.
export const GROUND_Y = VIEW.height - LAYOUT.bottomBarHeight - 8;

// The scoring zone: a glowing pit on the ground where challenge targets land.
export const ZONE = { x: 90, y: GROUND_Y - 46, w: 190, h: 46 };

export function createWorld(seed) {
  return {
    seed,
    rng: createRng(seed),
    bodies: [],
    particles: [],
    floatingTexts: [],
    mode: 'sandbox',        // 'sandbox' | 'challenge'
    screen: 'title',        // 'title' | 'play' | 'paused' | 'end' | 'help'
    prevScreen: 'play',
    gravitySign: 1,
    wind: 0,                // -1 left, 0 off, 1 right
    windAccel: 0,
    frozen: false,
    paused: false,
    selectedPart: 0,        // index into PARTS
    activeTool: 'grab',     // 'grab' | 'bomb' | 'erase'
    score: 0,
    combo: 0,
    comboTimer: 0,
    targetsScored: 0,
    targetsTotal: CHALLENGE.targetsToWin,
    timeLeft: CHALLENGE.durationSeconds,
    stars: 0,
    shake: 0,               // screen shake magnitude, decays each frame
    shakeX: 0,
    shakeY: 0,
    stepCount: 0,
    timeSeconds: 0,
    impacts: [],            // {x, y, strength, material} for sound + dust
    grabbed: null,          // body currently dragged by the mouse
    grabPoint: null,
    mouse: { x: 0, y: 0, down: false },
    stats: { spawned: 0, exploded: 0, toppled: 0 },
    message: '',
    messageTimer: 0,
  };
}

// ---- spawning ---------------------------------------------------------------

export function spawnPart(world, partIndex, x, y, opts = {}) {
  if (world.bodies.length >= WORLD.maxBodies) return null;
  const part = PARTS[partIndex % PARTS.length];
  const body = createBody(part.shape, part.material, x, y, {
    size: part.size,
    length: part.shape === 'plank' ? part.size : undefined,
    angle: opts.angle ?? world.rng.range(-0.12, 0.12),
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
  });
  world.bodies.push(body);
  world.stats.spawned++;
  return body;
}

export function spawnBody(world, shape, material, x, y, opts = {}) {
  if (world.bodies.length >= WORLD.maxBodies) return null;
  const body = createBody(shape, material, x, y, opts);
  world.bodies.push(body);
  world.stats.spawned++;
  return body;
}

// A static platform the challenge tower stands on.
export function addPlatform(world, x, y, w, h) {
  const body = createBody('box', 'stone', x, y, { size: 0 });
  body.w = w;
  body.h = h;
  body.static = true;
  body.invMass = 0;
  body.invInertia = 0;
  body.mass = Infinity;
  body.material = 'stone';
  world.bodies.push(body);
  return body;
}

// ---- particles, explosions and scoring --------------------------------------

export function addParticles(world, x, y, count, color, speed, life, size) {
  for (let i = 0; i < count; i++) {
    const a = world.rng.range(0, Math.PI * 2);
    const s = world.rng.range(speed * 0.3, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - speed * 0.25,
      life: world.rng.range(life * 0.5, life),
      maxLife: life,
      size: world.rng.range(size * 0.5, size * 1.4),
      color,
    });
  }
  if (world.particles.length > 600) world.particles.splice(0, world.particles.length - 600);
}

export function addFloatingText(world, x, y, text, color) {
  world.floatingTexts.push({ x, y, text, color: color || '#f4f1e6', life: 1.4, maxLife: 1.4 });
}

// Detonate an explosion at (x, y): push bodies away, burst particles, shake.
export function explode(world, x, y, power) {
  const radius = 260;
  const strength = power || 900;
  for (const body of world.bodies) {
    if (body.static || body.frozen) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    if (dist > radius + 60) continue;
    const falloff = 1 - Math.min(1, dist / (radius + 60));
    const push = strength * falloff;
    body.vx += (dx / dist) * push;
    body.vy += (dy / dist) * push - 120;
    body.av += world.rng.range(-6, 6) * falloff;
    body.asleep = false;
  }
  addParticles(world, x, y, 42, '#ff9a3d', 420, 0.9, 7);
  addParticles(world, x, y, 26, '#ffd94d', 300, 0.7, 5);
  addParticles(world, x, y, 30, '#5a5f6b', 180, 1.4, 9);
  world.shake = Math.min(22, world.shake + 16);
  world.stats.exploded++;
  world.impacts.push({ x, y, strength: 1, kind: 'boom' });
}

// A bomb body goes off: remove it and explode at its position.
function detonateBomb(world, bomb) {
  if (bomb.exploded) return;
  bomb.exploded = true;
  world.bodies = world.bodies.filter((b) => b !== bomb);
  explode(world, bomb.x, bomb.y, 950);
}

// Score a target that landed in the zone, with a combo bonus.
function scoreTarget(world, target) {
  if (target.scored) return;
  target.scored = true;
  const comboBonus = world.combo > 0 ? CHALLENGE.comboBonus * world.combo : 0;
  const gained = CHALLENGE.pointsPerTarget + comboBonus;
  world.score += gained;
  world.targetsScored++;
  world.combo++;
  world.comboTimer = CHALLENGE.comboWindowSeconds;
  addParticles(world, target.x, target.y, 30, '#ffd94d', 260, 1.0, 6);
  addFloatingText(world, target.x, target.y - 40, `+${gained}`, '#ffd94d');
  world.impacts.push({ x: target.x, y: target.y, strength: 0.7, kind: 'score' });
  if (world.targetsScored >= world.targetsTotal) finishChallenge(world, true);
}

function finishChallenge(world, won) {
  world.screen = 'end';
  world.stars = won ? 3 : world.targetsScored >= 2 ? 2 : world.targetsScored >= 1 ? 1 : 0;
  world.message = won ? 'Tower toppled — all targets in the pit!' : 'Time up!';
  world.messageTimer = 3;
}

// ---- tools ------------------------------------------------------------------

export function flipGravity(world) {
  world.gravitySign *= -1;
  world.shake = Math.min(18, world.shake + 8);
  for (const body of world.bodies) {
    if (!body.static) body.asleep = false;
  }
  world.impacts.push({ x: VIEW.width / 2, y: VIEW.height / 2, strength: 0.5, kind: 'flip' });
}

export function cycleWind(world) {
  world.wind = world.wind === 0 ? 1 : world.wind === 1 ? -1 : 0;
  world.windAccel = world.wind * 170;
}

export function toggleFreeze(world) {
  world.frozen = !world.frozen;
  if (world.frozen) {
    for (const body of world.bodies) { body.vx = 0; body.vy = 0; body.av = 0; }
  }
}

export function resetWorld(world, mode) {
  const seed = world.seed;
  const rng = world.rng;
  world.bodies = [];
  world.particles = [];
  world.floatingTexts = [];
  world.impacts = [];
  world.score = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.targetsScored = 0;
  world.timeLeft = CHALLENGE.durationSeconds;
  world.stars = 0;
  world.gravitySign = 1;
  world.wind = 0;
  world.windAccel = 0;
  world.frozen = false;
  world.grabbed = null;
  world.shake = 0;
  world.timeSeconds = 0;
  world.stepCount = 0;
  resetBodyIds();
  if (mode) world.mode = mode;
  if (world.mode === 'challenge') buildChallengeScene(world);
  else buildSandboxScene(world);
  void seed;
  void rng;
}

// ---- the fixed step -----------------------------------------------------------

export function stepWorld(world, dt) {
  if (world.paused || world.screen === 'title' || world.screen === 'end') {
    // The world behind the title and end screens still settles gently.
    if (world.screen === 'title' || world.screen === 'end') stepBodies(world, dt, true);
    return;
  }
  if (world.frozen) return;
  world.timeSeconds += dt;
  world.stepCount++;
  if (world.mode === 'challenge' && world.screen === 'play') {
    world.timeLeft -= dt;
    if (world.comboTimer > 0) {
      world.comboTimer -= dt;
      if (world.comboTimer <= 0) world.combo = 0;
    }
    if (world.timeLeft <= 0) {
      world.timeLeft = 0;
      finishChallenge(world, false);
    }
  }
  stepBodies(world, dt, false);
  // Particles and floating texts age every step.
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const t of world.floatingTexts) { t.y -= 34 * dt; t.life -= dt; }
  world.floatingTexts = world.floatingTexts.filter((t) => t.life > 0);
  if (world.messageTimer > 0) world.messageTimer -= dt;
  world.shake = Math.max(0, world.shake - 40 * dt);
  world.shakeX = world.rng.range(-1, 1) * world.shake;
  world.shakeY = world.rng.range(-1, 1) * world.shake;
}

function stepBodies(world, dt, gentle) {
  const gravity = WORLD.gravity * world.gravitySign;
  const sub = WORLD.substeps;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    // Mouse grab: a spring pulls the grabbed body toward the cursor.
    if (world.grabbed && !world.grabbed.static) {
      const g = world.grabbed;
      const k = 26;
      g.vx += (world.mouse.x - g.x) * k * h;
      g.vy += (world.mouse.y - g.y) * k * h;
      g.vx *= 0.86;
      g.vy *= 0.86;
      g.av *= 0.8;
    }
    for (const body of world.bodies) {
      if (body.static) continue;
      integrateBody(body, h, gentle ? gravity * 0.4 : gravity, world.windAccel);
    }
    const list = world.bodies;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const impulse = collidePair(list[i], list[j]);
        if (impulse > 900) {
          const cx = (list[i].x + list[j].x) / 2;
          const cy = (list[i].y + list[j].y) / 2;
          world.impacts.push({
            x: cx, y: cy,
            strength: Math.min(1, impulse / 4000),
            kind: 'hit',
            material: list[i].material,
          });
        }
      }
    }
    for (const body of list) {
      if (body.static) continue;
      const hardest = collideBounds(body, GROUND_Y);
      if (hardest > 500) {
        world.impacts.push({
          x: body.x, y: Math.min(body.y + (body.r || body.h / 2), GROUND_Y),
          strength: Math.min(1, hardest / 900),
          kind: 'hit',
          material: body.material,
        });
        addParticles(world, body.x, GROUND_Y - 4, 3, '#c9b18a', 90, 0.5, 3);
      }
      // Bombs blow up on a hard landing.
      if (body.material === 'bomb' && hardest > 620) detonateBomb(world, body);
      // Sleep a body that has come to rest on the ground.
      const speed = bodySpeed(body);
      if (speed < WORLD.sleepSpeed && Math.abs(body.av) < WORLD.sleepSpin && body.y > GROUND_Y - (body.r || body.h / 2) - 4) {
        body.vx = 0; body.vy = 0; body.av = 0; body.asleep = true;
      } else {
        body.asleep = false;
      }
    }
  }
  // Bombs that were thrown really hard also detonate on body impact.
  for (const body of [...world.bodies]) {
    if (body.material === 'bomb' && bodySpeed(body) > 950) detonateBomb(world, body);
  }
  // Challenge scoring: targets inside the pit zone.
  if (world.mode === 'challenge') {
    for (const body of world.bodies) {
      if (body.isTarget && !body.scored
        && body.x > ZONE.x && body.x < ZONE.x + ZONE.w
        && body.y > ZONE.y - 30 && body.y < GROUND_Y + 10) {
        scoreTarget(world, body);
      }
    }
  }
  // Keep the impact list short; the audio layer drains it each frame.
  if (world.impacts.length > 24) world.impacts.splice(0, world.impacts.length - 24);
}

// Find the topmost non-static body under a point (for grabbing and erasing).
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.static) continue;
    if (b.shape === 'circle') {
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy <= b.r * b.r) return b;
    } else {
      const cos = Math.cos(-b.angle);
      const sin = Math.sin(-b.angle);
      const lx = (x - b.x) * cos - (y - b.y) * sin;
      const ly = (x - b.x) * sin + (y - b.y) * cos;
      if (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return b;
    }
  }
  return null;
}

export { MATERIALS };


// A lively sandbox scene: a small pyramid, a plank bridge and scattered
// balls, built from the world's seeded RNG so it replays identically.
export function buildSandboxScene(world) {
  const rng = world.rng;
  const base = GROUND_Y;
  // Pyramid of crates on the left.
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3 - row; col++) {
      spawnBody(world, 'box', 'wood',
        210 + col * 56 + row * 28, base - 28 - row * 52, { size: 52, angle: 0 });
    }
  }
  // A plank balanced on two crates, with a metal ball on top.
  spawnBody(world, 'box', 'wood', 430, base - 28, { size: 52, angle: 0 });
  spawnBody(world, 'box', 'wood', 590, base - 28, { size: 52, angle: 0 });
  spawnBody(world, 'plank', 'wood', 510, base - 64, { length: 210, angle: 0 });
  spawnBody(world, 'circle', 'metal', 510, base - 110, { size: 48, angle: 0 });
  // Scattered balls and a balloon drifting up.
  const scatter = [
    ['rubber', 760, base - 60], ['wood', 830, base - 40],
    ['metal', 900, base - 50], ['rubber', 980, base - 70],
  ];
  for (const [mat, x, y] of scatter) {
    spawnBody(world, 'circle', mat, x + rng.range(-8, 8), y, { size: 48, angle: 0 });
  }
  spawnBody(world, 'circle', 'balloon', 1080, base - 220, { size: 60, angle: 0 });
  spawnBody(world, 'circle', 'bomb', 700, base - 200, { size: 48, angle: 0 });
}

// The challenge: a tower of crates and planks on a platform, three golden
// target blocks on top. Knock the targets into the glowing pit (left) to score.
export function buildChallengeScene(world) {
  const rng = world.rng;
  addPlatform(world, 930, GROUND_Y - 26, 340, 52);
  const px = 930;
  const base = GROUND_Y - 52;
  // Two crate columns with planks between them (levels stack exactly: a
  // 52-tall crate plus a 16-thick plank is a 68 px level).
  for (let level = 0; level < 3; level++) {
    const y = base - 28 - level * 68;
    spawnBody(world, 'box', 'wood', px - 78, y, { size: 52, angle: 0 });
    spawnBody(world, 'box', 'wood', px + 78, y, { size: 52, angle: 0 });
    spawnBody(world, 'plank', 'wood', px, y - 34, { length: 210, angle: 0 });
  }
  // Golden targets resting on the top plank.
  for (let i = -1; i <= 1; i++) {
    spawnBody(world, 'box', 'gold', px + i * 58, base - 230,
      { size: 48, angle: 0, isTarget: true });
  }
  // A few loose balls the player can throw at the tower.
  spawnBody(world, 'circle', 'rubber', 300, GROUND_Y - 26, { size: 48, angle: 0 });
  spawnBody(world, 'circle', 'metal', 380, GROUND_Y - 26, { size: 48, angle: 0 });
  spawnBody(world, 'circle', 'bomb', 220, GROUND_Y - 26, { size: 48, angle: 0 });
  spawnBody(world, 'circle', 'balloon', 120, GROUND_Y - 200, { size: 60, angle: 0 });
  void rng;
}
