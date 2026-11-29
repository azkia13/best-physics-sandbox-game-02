// shots.js — deterministic screenshot autopilot. Each shot builds a scene
// from a fixed seed, steps the simulation a fixed number of 1/60 s steps,
// then leaves the world exactly as it is for one rendered frame. No wall
// clock, no Math.random, no audio: the same shot always renders the same
// pixels, so the screenshots are byte-identical when retaken.
import { VIEW, WORLD } from './config.js';
import { buildChallengeScene, buildSandboxScene, explode, spawnBody, stepWorld } from './world.js';
import { CHALLENGE } from './config.js';

export const SHOTS = {
  start: 'title screen over a settled sandbox scene',
  play: 'challenge tower mid-collapse, toolbar visible',
  collapse: 'explosion mid-blast, bodies flying',
  end: 'challenge end screen with score and stars',
};

// Run `count` fixed steps of the world.
function runSteps(world, count) {
  for (let i = 0; i < count; i++) stepWorld(world, WORLD.stepSeconds);
}

// Shot 1 — the title screen over a sandbox that has already settled.
function shotStart(world) {
  buildSandboxScene(world);
  world.screen = 'play';
  runSteps(world, 300);
  world.screen = 'title';
}

// Shot 2 — the challenge tower, hit by a fast metal ball, caught while the
// crates are still tumbling.
function shotPlay(world) {
  buildChallengeScene(world);
  world.mode = 'challenge';
  world.screen = 'play';
  // A heavy ball hurled at the tower, plus a rubber ball already bouncing.
  spawnBody(world, 'circle', 'metal', 640, 420, { size: 48, vx: 520, vy: -80 });
  spawnBody(world, 'circle', 'rubber', 480, 260, { size: 48, vx: 180, vy: 60 });
  spawnBody(world, 'circle', 'wood', 760, 180, { size: 52, vx: 120, vy: 40 });
  runSteps(world, 150);
}

// Shot 3 — an explosion going off inside the sandbox pyramid: crates and
// balls mid-flight, dust and sparks everywhere.
function shotCollapse(world) {
  buildSandboxScene(world);
  world.screen = 'play';
  runSteps(world, 150);
  explode(world, 320, 480, 1100);
  runSteps(world, 26);
  // A second, smaller blast on the right so the whole scene is in motion.
  explode(world, 880, 420, 700);
  runSteps(world, 18);
}

// Shot 4 — the challenge finished: all three targets in the pit, the end
// screen showing the score and three stars.
function shotEnd(world) {
  buildChallengeScene(world);
  world.mode = 'challenge';
  world.screen = 'play';
  // Drop the golden targets from above the pit so they fall in and score.
  const targets = world.bodies.filter((b) => b.isTarget);
  targets.forEach((target, i) => {
    target.x = 130 + i * 55;
    target.y = 480;
    target.vx = 0;
    target.vy = 0;
  });
  runSteps(world, 10);
  // A few balls still bouncing behind the end screen for a lively backdrop.
  spawnBody(world, 'circle', 'rubber', 700, 200, { size: 48, vx: -140, vy: 0 });
  spawnBody(world, 'circle', 'wood', 900, 150, { size: 52, vx: 90, vy: 0 });
  runSteps(world, 40);
  world.score = Math.max(world.score, CHALLENGE.pointsPerTarget * 3 + 50);
  world.stars = 3;
}

// Play one named shot on a fresh world built from `seed`. Returns the world
// ready to render exactly once. Unknown names fall back to the start shot.
export function runShot(world, name) {
  world.screen = 'play';
  world.timeSeconds = 0;
  world.stepCount = 0;
  if (name === 'play') shotPlay(world);
  else if (name === 'collapse') shotCollapse(world);
  else if (name === 'end') shotEnd(world);
  else shotStart(world);
  // Freeze any further motion: the screenshot is one rendered frame.
  world.shake = 0;
  world.shakeX = 0;
  world.shakeY = 0;
  return world;
}

// Read the shot name from the page URL (?shot=play&seed=1). Returns null
// when the page is opened for normal play.
export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number(params.get('seed') || '1') || 1;
  return { shot, seed };
}

