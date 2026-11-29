// physics.js — a small original 2D rigid-body engine written for this game:
// circles and oriented boxes, gravity, wind, buoyancy, impulse collisions
// with restitution and friction, and positional correction. No library.
import { LAYOUT, MATERIALS, WORLD, VIEW } from './config.js';

let nextBodyId = 1;

// Create a body. shape is 'circle' | 'box' | 'plank'; plank is a long thin box.
export function createBody(shape, material, x, y, options = {}) {
  const mat = MATERIALS[material] || MATERIALS.wood;
  const isPlank = shape === 'plank';
  const w = isPlank ? (options.length || 150) : (options.size || 52);
  const h = isPlank ? 16 : (options.size || 52);
  const r = options.size ? options.size / 2 : 26;
  const area = shape === 'circle' ? Math.PI * r * r : w * h;
  const mass = area * mat.density / 1000;
  const inertia = shape === 'circle'
    ? 0.5 * mass * r * r
    : (mass * (w * w + h * h)) / 12;
  return {
    id: nextBodyId++,
    shape: shape === 'circle' ? 'circle' : 'box',
    material,
    x, y,
    vx: options.vx || 0,
    vy: options.vy || 0,
    angle: options.angle || 0,
    av: options.av || 0,
    r, w, h,
    mass,
    invMass: mass > 0 ? 1 / mass : 0,
    inertia,
    invInertia: inertia > 0 ? 1 / inertia : 0,
    restitution: options.restitution ?? mat.restitution,
    friction: options.friction ?? mat.friction,
    static: !!options.static,
    frozen: false,
    asleep: false,
    isTarget: !!options.isTarget,
    scored: false,
    exploded: false,
    age: 0,
    trail: [],
  };
}

// Reset the body id counter (used when a deterministic scene is rebuilt).
export function resetBodyIds() { nextBodyId = 1; }

// Rotate a point (px, py) by an angle.
function rotate(px, py, cos, sin) {
  return { x: px * cos - py * sin, y: px * sin + py * cos };
}

// The four world-space corners of a box body.
export function boxCorners(body) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  const hw = body.w / 2;
  const hh = body.h / 2;
  return [
    rotate(-hw, -hh, cos, sin),
    rotate(hw, -hh, cos, sin),
    rotate(hw, hh, cos, sin),
    rotate(-hw, hh, cos, sin),
  ].map((p) => ({ x: body.x + p.x, y: body.y + p.y }));
}

// Integrate one fixed step for a single body (forces already applied by the
// caller through ax/ay). Balloons rise instead of falling.
export function integrateBody(body, dt, gravity, windAccel) {
  if (body.static || body.frozen) return;
  const ax = windAccel;
  const ay = body.material === 'balloon' ? -gravity * 0.45 : gravity;
  body.vx += ax * dt;
  body.vy += ay * dt;
  const drag = Math.max(0, 1 - WORLD.airDrag * dt);
  body.vx *= drag;
  body.vy *= drag;
  body.av *= Math.max(0, 1 - WORLD.angularDrag * dt);
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  body.angle += body.av * dt;
  body.age += dt;
  // Trail for motion lines: keep the last few centres.
  body.trail.push({ x: body.x, y: body.y });
  if (body.trail.length > 10) body.trail.shift();
}

// Keep a body inside the room: floor, ceiling and side walls. Returns the
// hardest impact speed this step, so the caller can play a thud or explode.
export function collideBounds(body, groundY) {
  let hardest = 0;
  const floorY = groundY;
  const ceilY = LAYOUT.topBarHeight;
  const leftX = WORLD.wallThickness;
  const rightX = VIEW.width - WORLD.wallThickness;
  if (body.shape === 'circle') {
    if (body.y + body.r > floorY) {
      hardest = Math.max(hardest, Math.abs(body.vy));
      body.y = floorY - body.r;
      body.vy = -body.vy * body.restitution;
      body.vx *= 1 - body.friction * 0.2;
      if (Math.abs(body.vy) < 12) body.vy = 0;
    }
    if (body.y - body.r < ceilY) {
      hardest = Math.max(hardest, Math.abs(body.vy));
      body.y = ceilY + body.r;
      body.vy = -body.vy * body.restitution;
      if (Math.abs(body.vy) < 12) body.vy = 0;
    }
    if (body.x - body.r < leftX) {
      hardest = Math.max(hardest, Math.abs(body.vx));
      body.x = leftX + body.r;
      body.vx = -body.vx * body.restitution;
    }
    if (body.x + body.r > rightX) {
      hardest = Math.max(hardest, Math.abs(body.vx));
      body.x = rightX - body.r;
      body.vx = -body.vx * body.restitution;
    }
  } else {
    // Box: push every corner back inside, then damp the velocity along the
    // wall normal. Corners are recomputed after the push.
    for (let pass = 0; pass < 2; pass++) {
      const corners = boxCorners(body);
      let pushX = 0;
      let pushY = 0;
      let hitVy = 0;
      let hitVx = 0;
      for (const c of corners) {
        if (c.y > floorY) { pushY = Math.min(pushY, floorY - c.y); hitVy = Math.max(hitVy, Math.abs(body.vy)); }
        if (c.y < ceilY) { pushY = Math.max(pushY, ceilY - c.y); hitVy = Math.max(hitVy, Math.abs(body.vy)); }
        if (c.x < leftX) { pushX = Math.max(pushX, leftX - c.x); hitVx = Math.max(hitVx, Math.abs(body.vx)); }
        if (c.x > rightX) { pushX = Math.min(pushX, rightX - c.x); hitVx = Math.max(hitVx, Math.abs(body.vx)); }
      }
      if (pushX === 0 && pushY === 0) break;
      body.x += pushX;
      body.y += pushY;
      hardest = Math.max(hardest, hitVx, hitVy);
      if (pushY < 0 && body.vy > 0) {
        body.vy = -body.vy * body.restitution;
        body.vx *= 1 - body.friction * 0.2;
        if (Math.abs(body.vy) < 12) body.vy = 0;
      }
      if (pushY > 0 && body.vy < 0) body.vy = -body.vy * body.restitution;
      if (pushX !== 0) body.vx = -body.vx * body.restitution;
    }
  }
  return hardest;
}

// ---- collision resolution -------------------------------------------------

// Apply an impulse at a contact point, with angular effect, to both bodies.
function applyImpulse(a, b, nx, ny, contactX, contactY, restitution, friction) {
  const raX = contactX - a.x;
  const raY = contactY - a.y;
  const rbX = contactX - b.x;
  const rbY = contactY - b.y;
  const vaX = a.vx - a.av * raY;
  const vaY = a.vy + a.av * raX;
  const vbX = b.vx - b.av * rbY;
  const vbY = b.vy + b.av * rbX;
  const rvX = vbX - vaX;
  const rvY = vbY - vaY;
  const velAlong = rvX * nx + rvY * ny;
  if (velAlong > 0) return 0;
  const raCross = raX * ny - raY * nx;
  const rbCross = rbX * ny - rbY * nx;
  const invMassSum = a.invMass + b.invMass
    + raCross * raCross * a.invInertia + rbCross * rbCross * b.invInertia;
  if (invMassSum === 0) return 0;
  const j = -(1 + restitution) * velAlong / invMassSum;
  const ix = j * nx;
  const iy = j * ny;
  a.vx -= ix * a.invMass;
  a.vy -= iy * a.invMass;
  a.av -= a.invInertia * (raX * iy - raY * ix);
  b.vx += ix * b.invMass;
  b.vy += iy * b.invMass;
  b.av += b.invInertia * (rbX * iy - rbY * ix);
  // Friction along the tangent.
  const tx = -ny;
  const ty = nx;
  const rvTX = (b.vx - b.av * rbY) - (a.vx - a.av * raY);
  const rvTY = (b.vy + b.av * rbX) - (a.vy + a.av * raX);
  const velTangent = rvTX * tx + rvTY * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  const jt = Math.max(-j * mu, Math.min(j * mu, -velTangent / invMassSum));
  a.vx -= jt * tx * a.invMass;
  a.vy -= jt * ty * a.invMass;
  a.av -= a.invInertia * (raX * jt * ty - raY * jt * tx);
  b.vx += jt * tx * b.invMass;
  b.vy += jt * ty * b.invMass;
  b.av += b.invInertia * (rbX * jt * ty - rbY * jt * tx);
  return Math.abs(j);
}

// Separate two overlapping bodies along the normal by the penetration depth.
function separate(a, b, nx, ny, depth) {
  const total = a.invMass + b.invMass;
  if (total === 0) return;
  const correction = Math.max(depth - 0.5, 0) * 0.8 / total;
  a.x -= nx * correction * a.invMass;
  a.y -= ny * correction * a.invMass;
  b.x += nx * correction * b.invMass;
  b.y += ny * correction * b.invMass;
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const minDist = a.r + b.r;
  if (distSq >= minDist * minDist || distSq === 0) return 0;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  const cx = a.x + nx * a.r;
  const cy = a.y + ny * a.r;
  separate(a, b, nx, ny, minDist - dist);
  return applyImpulse(a, b, nx, ny, cx, cy,
    Math.min(a.restitution, b.restitution), 0);
}

function collideCircleBox(circle, box) {
  const cos = Math.cos(-box.angle);
  const sin = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  const ddx = lx - cx;
  const ddy = ly - cy;
  const distSq = ddx * ddx + ddy * ddy;
  if (distSq >= circle.r * circle.r) return 0;
  let nx;
  let ny;
  let depth;
  if (distSq === 0) {
    // Centre inside the box: push out along the smallest axis.
    const px = hw - Math.abs(lx);
    const py = hh - Math.abs(ly);
    if (px < py) { nx = lx < 0 ? -1 : 1; ny = 0; depth = px + circle.r; }
    else { nx = 0; ny = ly < 0 ? -1 : 1; depth = py + circle.r; }
  } else {
    const dist = Math.sqrt(distSq);
    nx = ddx / dist;
    ny = ddy / dist;
    depth = circle.r - dist;
  }
  // Rotate the normal back to world space.
  const wcos = Math.cos(box.angle);
  const wsin = Math.sin(box.angle);
  const wnx = nx * wcos - ny * wsin;
  const wny = nx * wsin + ny * wcos;
  const contactX = box.x + (cx * wcos - cy * wsin);
  const contactY = box.y + (cx * wsin + cy * wcos);
  separate(circle, box, -wnx, -wny, depth);
  return applyImpulse(circle, box, -wnx, -wny, contactX, contactY,
    Math.min(circle.restitution, box.restitution), 0);
}

// Separating-axis test for two oriented boxes. Returns the impulse size.
function collideBoxBox(a, b) {
  const axes = [];
  for (const body of [a, b]) {
    const cos = Math.cos(body.angle);
    const sin = Math.sin(body.angle);
    axes.push({ x: cos, y: sin });
    axes.push({ x: -sin, y: cos });
  }
  const cornersA = boxCorners(a);
  const cornersB = boxCorners(b);
  let minOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    let minA = Infinity;
    let maxA = -Infinity;
    let minB = Infinity;
    let maxB = -Infinity;
    for (const c of cornersA) { const p = c.x * axis.x + c.y * axis.y; minA = Math.min(minA, p); maxA = Math.max(maxA, p); }
    for (const c of cornersB) { const p = c.x * axis.x + c.y * axis.y; minB = Math.min(minB, p); maxB = Math.max(maxB, p); }
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return 0;
    if (overlap < minOverlap) { minOverlap = overlap; bestAxis = axis; }
  }
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  separate(a, b, nx, ny, minOverlap);
  return applyImpulse(a, b, nx, ny, cx, cy,
    Math.min(a.restitution, b.restitution), 0);
}

// Resolve one pair of bodies. Returns the impulse size (0 when no contact).
export function collidePair(a, b) {
  if (a.static && b.static) return 0;
  if (a.frozen || b.frozen) return 0;
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle') return collideCircleBox(a, b);
  if (b.shape === 'circle') return collideCircleBox(b, a);
  return collideBoxBox(a, b);
}

// Speed of a body (used for impact sounds and bomb triggers).
export function bodySpeed(body) {
  return Math.sqrt(body.vx * body.vx + body.vy * body.vy);
}

