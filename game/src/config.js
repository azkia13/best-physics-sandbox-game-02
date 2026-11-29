// config.js — every tunable number for GRAVITY FORGE lives here, so the
// physics, the world and the renderer all agree on one set of constants.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = {
  gravity: 980,            // px / s^2, flipped by the gravity tool
  groundHeight: 64,        // ground strip thickness at the bottom
  wallThickness: 24,
  airDrag: 0.12,           // linear damping per second
  angularDrag: 0.35,
  maxBodies: 160,
  substeps: 2,             // physics substeps per 1/60 s frame
  stepSeconds: 1 / 60,
  sleepSpeed: 6,           // below this speed a resting body is put to sleep
  sleepSpin: 0.08,
};

// Materials: density drives mass, restitution drives bounce, friction drives
// grip. Every spawnable part is one of these materials.
export const MATERIALS = {
  wood:   { label: 'Wood',   density: 1.0, restitution: 0.22, friction: 0.55, color: '#b07a3e', dark: '#7d5426', light: '#d9a05f' },
  metal:  { label: 'Metal',  density: 3.2, restitution: 0.12, friction: 0.35, color: '#8d99a8', dark: '#5d6875', light: '#c3ccd8' },
  rubber: { label: 'Rubber', density: 0.8, restitution: 0.88, friction: 0.85, color: '#d64545', dark: '#962e2e', light: '#f07878' },
  balloon:{ label: 'Balloon',density: 0.12,restitution: 0.55, friction: 0.15, color: '#e86fb0', dark: '#b34a86', light: '#ff9ed2' },
  bomb:   { label: 'Bomb',   density: 1.2, restitution: 0.30, friction: 0.50, color: '#2e3138', dark: '#14161a', light: '#565d6b' },
  stone:  { label: 'Stone',  density: 2.1, restitution: 0.08, friction: 0.75, color: '#7a7f87', dark: '#54585f', light: '#a6abb5' },
  gold:   { label: 'Target', density: 1.1, restitution: 0.25, friction: 0.50, color: '#f2b705', dark: '#a67c00', light: '#ffd94d' },
};

// Spawnable parts on the toolbar, in keyboard order (keys 1..7).
export const PARTS = [
  { key: '1', id: 'wood-ball',    shape: 'circle', material: 'wood',   size: 26 },
  { key: '2', id: 'wood-crate',   shape: 'box',    material: 'wood',   size: 52 },
  { key: '3', id: 'wood-plank',   shape: 'plank',  material: 'wood',   size: 110 },
  { key: '4', id: 'metal-ball',   shape: 'circle', material: 'metal',  size: 24 },
  { key: '5', id: 'rubber-ball',  shape: 'circle', material: 'rubber', size: 24 },
  { key: '6', id: 'balloon',      shape: 'circle', material: 'balloon',size: 30 },
  { key: '7', id: 'bomb',         shape: 'circle', material: 'bomb',   size: 24 },
];

// Tools on the toolbar, in keyboard order.
export const TOOLS = [
  { id: 'grab',    label: 'Grab',    key: '',  hint: 'drag bodies to throw them' },
  { id: 'bomb',    label: 'Blast',   key: 'B', hint: 'click to detonate an explosion' },
  { id: 'erase',   label: 'Erase',   key: 'E', hint: 'click a body to remove it' },
  { id: 'gravity', label: 'Flip gravity', key: 'G', hint: 'reverse gravity' },
  { id: 'wind',    label: 'Wind',    key: 'W', hint: 'cycle wind: off / left / right' },
  { id: 'freeze',  label: 'Freeze',  key: 'F', hint: 'freeze / unfreeze the world' },
  { id: 'reset',   label: 'Reset',   key: 'R', hint: 'clear all spawned bodies' },
];

export const CHALLENGE = {
  durationSeconds: 90,
  targetsToWin: 3,
  pointsPerTarget: 100,
  comboWindowSeconds: 3,
  comboBonus: 25,
};

// The toolbar layout: how many pixels the bottom bar and the top bar take,
// so the playfield, the renderer and the input code all measure the same way.
export const LAYOUT = {
  topBarHeight: 46,
  bottomBarHeight: 78,
  playTop: 46,
};

// Small helper the HUD uses to name the active spawn part.
export function partLabel(partId) {
  const part = PARTS.find((p) => p.id === partId);
  return part ? `${part.key}. ${MATERIALS[part.material].label} ${part.shape}` : '—';
}

export const PALETTE = {
  skyTop: '#1d2b4a',
  skyBottom: '#4a6b8a',
  ground: '#3d6b35',
  groundTop: '#5da24a',
  platform: '#6b4a2b',
  platformTop: '#8a6136',
  zone: '#f2b705',
  text: '#f4f1e6',
  muted: '#b9c2cc',
  panel: 'rgba(12, 18, 32, 0.78)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  accent: '#f2b705',
  danger: '#e5484d',
};
