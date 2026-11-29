// main.js — boots the game: wires the canvas, the world, input, audio and
// the renderer together, then runs the fixed-timestep loop. In shot mode
// (?shot=<name>&seed=1) it instead plays one deterministic scene and renders
// exactly one frame, then signals window.__shotReady for the screenshot tool.
import { VIEW, WORLD } from './config.js';
import { buildSandboxScene, createWorld, stepWorld } from './world.js';
import { attachInput } from './input.js';
import { createAudio, drainImpacts } from './audio.js';
import { render } from './render.js';
import { runShot, shotFromUrl } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const audio = createAudio();
const shot = shotFromUrl();
const world = createWorld(shot ? shot.seed : 20261129);
attachInput(canvas, world, audio);

// Fit the fixed 1280x720 canvas into the window while keeping its ratio.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

if (shot) {
  // Deterministic screenshot mode: no animation loop, no audio, one frame.
  runShot(world, shot.shot);
  render(world, ctx, 60);
  window.__shotReady = true;
} else {
  // Normal play: a sandbox scene behind the title screen.
  buildSandboxScene(world);
  startLoop();
}

// The game loop: fixed 1/60 s simulation steps, render every frame.
function startLoop() {
  let last = performance.now();
  let accumulator = 0;
  let frames = 0;
  let fpsTimer = 0;
  let fps = 60;

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(100, now - last);
    last = now;
    accumulator += elapsed / 1000;
    let steps = 0;
    while (accumulator >= WORLD.stepSeconds && steps < 5) {
      stepWorld(world, WORLD.stepSeconds);
      accumulator -= WORLD.stepSeconds;
      steps++;
    }
    if (steps === 5) accumulator = 0;
    drainImpacts(audio, world);
    frames++;
    fpsTimer += elapsed;
    if (fpsTimer >= 500) {
      fps = Math.round((frames * 1000) / fpsTimer);
      frames = 0;
      fpsTimer = 0;
    }
    render(world, ctx, fps);
  }
  requestAnimationFrame(frame);
}
