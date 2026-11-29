// input.js — mouse and keyboard controls. The canvas is a fixed 1280x720
// logical space scaled by CSS, so every pointer event is mapped back into
// game coordinates before hit-testing the toolbar, the title buttons or a body.
import { LAYOUT, PARTS, TOOLS, VIEW } from './config.js';
import { bodyAt, cycleWind, explode, flipGravity, resetWorld, spawnPart, toggleFreeze } from './world.js';
import { ensureAudio, playClick, playPop } from './audio.js';

const SLOT_W = 62;
const SLOT_H = 58;
const TOOL_W = 86;

// The toolbar rectangles, shared with the renderer so what you see is what
// you click. Part slots run left, tool buttons run right.
export function toolbarLayout() {
  const y = VIEW.height - LAYOUT.bottomBarHeight + 10;
  const parts = PARTS.map((part, i) => ({
    part, index: i,
    x: 14 + i * (SLOT_W + 6), y, w: SLOT_W, h: SLOT_H,
  }));
  const tools = TOOLS.map((tool, i) => ({
    tool,
    x: VIEW.width - 14 - (TOOLS.length - i) * (TOOL_W + 6) + 6, y, w: TOOL_W, h: SLOT_H,
  }));
  return { parts, tools };
}

// The two big buttons on the title screen.
export function titleButtons() {
  const w = 250;
  const h = 64;
  const y = 470;
  return [
    { mode: 'sandbox', label: 'SANDBOX', x: VIEW.width / 2 - w - 16, y, w, h },
    { mode: 'challenge', label: 'CHALLENGE', x: VIEW.width / 2 + 16, y, w, h },
  ];
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

// Map a pointer event to game coordinates.
export function eventPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW.width / rect.width),
    y: (event.clientY - rect.top) * (VIEW.height / rect.height),
  };
}

// Start a mode from the title screen: reset the world, enter play.
export function startMode(world, mode) {
  resetWorld(world, mode);
  world.screen = 'play';
  world.mode = mode;
  world.message = mode === 'challenge'
    ? 'Knock the golden targets into the pit!'
    : 'Build anything — drag bodies to throw them!';
  world.messageTimer = 3.5;
}

export function attachInput(canvas, world, audio) {
  const layout = toolbarLayout();

  function toolbarHit(x, y) {
    for (const slot of layout.parts) {
      if (inRect(x, y, slot)) return { type: 'part', index: slot.index };
    }
    for (const btn of layout.tools) {
      if (inRect(x, y, btn)) return { type: 'tool', id: btn.tool.id };
    }
    return null;
  }

  function runTool(world2, toolId) {
    if (toolId === 'gravity') { flipGravity(world2); return; }
    if (toolId === 'wind') { cycleWind(world2); return; }
    if (toolId === 'freeze') { toggleFreeze(world2); return; }
    if (toolId === 'reset') { resetWorld(world2); return; }
    world2.activeTool = toolId;
  }

  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio(audio);
    const p = eventPoint(canvas, event);
    world.mouse.x = p.x;
    world.mouse.y = p.y;
    world.mouse.down = true;
    if (world.screen === 'title') {
      for (const btn of titleButtons()) {
        if (inRect(p.x, p.y, btn)) { playClick(audio); startMode(world, btn.mode); return; }
      }
      return;
    }
    if (world.screen === 'end') {
      // Clicking anywhere on the end screen offers a fresh run.
      if (p.y > 430 && p.y < 500) {
        playClick(audio);
        startMode(world, world.mode);
      }
      return;
    }
    if (world.screen !== 'play') return;
    // Toolbar first.
    if (p.y >= VIEW.height - LAYOUT.bottomBarHeight) {
      const hit = toolbarHit(p.x, p.y);
      if (hit) {
        playClick(audio);
        if (hit.type === 'part') { world.selectedPart = hit.index; world.activeTool = 'grab'; }
        else runTool(world, hit.id);
        return;
      }
    }
    // Playfield: erase, blast, or grab/spawn.
    if (world.activeTool === 'erase') {
      const body = bodyAt(world, p.x, p.y);
      if (body && !body.isTarget) {
        world.bodies = world.bodies.filter((b) => b !== body);
        playPop(audio);
      }
      return;
    }
    if (world.activeTool === 'bomb') {
      explode(world, p.x, p.y, 900);
      return;
    }
    const body = bodyAt(world, p.x, p.y);
    if (body) {
      world.grabbed = body;
      world.grabPoint = { x: p.x - body.x, y: p.y - body.y };
      body.asleep = false;
    } else if (p.y < VIEW.height - LAYOUT.bottomBarHeight - 4 && p.y > LAYOUT.topBarHeight) {
      spawnPart(world, world.selectedPart, p.x, p.y);
      playClick(audio);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = eventPoint(canvas, event);
    world.mouse.x = p.x;
    world.mouse.y = p.y;
  });

  function releasePointer() {
    world.mouse.down = false;
    world.grabbed = null;
    world.grabPoint = null;
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    const p = eventPoint(canvas, event);
    const body = bodyAt(world, p.x, p.y);
    if (body && !body.isTarget && world.screen === 'play') {
      world.bodies = world.bodies.filter((b) => b !== body);
      playPop(audio);
    }
  });

  window.addEventListener('keydown', (event) => {
    ensureAudio(audio);
    const key = event.key.toLowerCase();
    if (world.screen === 'title') {
      if (key === 'enter') { playClick(audio); startMode(world, 'sandbox'); }
      if (key === 'c') { playClick(audio); startMode(world, 'challenge'); }
      return;
    }
    if (world.screen === 'end') {
      if (key === 'enter' || key === 'r') { playClick(audio); startMode(world, world.mode); }
      return;
    }
    if (key === ' ' || key === 'p') {
      event.preventDefault();
      if (world.screen === 'play') { world.prevScreen = 'play'; world.screen = 'paused'; }
      else if (world.screen === 'paused') { world.screen = 'play'; }
      playClick(audio);
      return;
    }
    if (key === 'escape') {
      if (world.screen === 'play') { world.screen = 'paused'; }
      else if (world.screen === 'paused') { world.screen = 'play'; }
      else if (world.screen === 'help') { world.screen = world.prevScreen; }
      return;
    }
    if (world.screen === 'help') {
      if (key === 'h') world.screen = world.prevScreen;
      return;
    }
    if (world.screen !== 'play') return;
    if (key >= '1' && key <= '7') {
      world.selectedPart = Number(key) - 1;
      world.activeTool = 'grab';
      playClick(audio);
      return;
    }
    if (key === 'g') { flipGravity(world); playClick(audio); }
    else if (key === 'b') { world.activeTool = 'bomb'; playClick(audio); }
    else if (key === 'e') { world.activeTool = 'erase'; playClick(audio); }
    else if (key === 'w') { cycleWind(world); playClick(audio); }
    else if (key === 'f') { toggleFreeze(world); playClick(audio); }
    else if (key === 'r') { resetWorld(world); playClick(audio); }
    else if (key === 'h') { world.prevScreen = 'play'; world.screen = 'help'; }
    else if (key === 'm') { playClick(audio); startMode(world, world.mode === 'challenge' ? 'sandbox' : 'challenge'); }
  });
}

