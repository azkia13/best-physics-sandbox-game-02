// render.js — draws everything on the canvas: the sky, the ground, the
// bodies with per-material texture, particles, motion trails, the HUD, the
// toolbar and the title / pause / help / end screens.
import { CHALLENGE, LAYOUT, MATERIALS, PALETTE, VIEW, WORLD } from './config.js';
import { GROUND_Y, ZONE } from './world.js';
import { boxCorners } from './physics.js';
import { hash2 } from './random.js';
import { titleButtons, toolbarLayout } from './input.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, world) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stars (fixed positions from a hash, so they never flicker between runs).
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 70; i++) {
    const x = hash2(i, 1) * VIEW.width;
    const y = hash2(i, 2) * 300;
    const s = hash2(i, 3) * 2 + 0.6;
    ctx.fillRect(x, y, s, s);
  }
  // A low moon and drifting clouds.
  ctx.fillStyle = '#f4ead0';
  ctx.beginPath();
  ctx.arc(1120, 90, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244,234,208,0.85)';
  ctx.beginPath();
  ctx.arc(1108, 82, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 5; i++) {
    const cx = ((hash2(i, 7) * 1200 + world.timeSeconds * (6 + i * 2)) % 1400) - 60;
    const cy = 60 + hash2(i, 8) * 160;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70 + i * 12, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGround(ctx, world) {
  // Ground strip.
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, GROUND_Y, VIEW.width, WORLD.groundHeight);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, GROUND_Y, VIEW.width, 10);
  // Grass tufts, fixed by hash.
  ctx.strokeStyle = '#79c25f';
  ctx.lineWidth = 2;
  for (let i = 0; i < 60; i++) {
    const x = hash2(i, 11) * VIEW.width;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 2);
    ctx.lineTo(x + 3, GROUND_Y - 7);
    ctx.moveTo(x + 6, GROUND_Y + 2);
    ctx.lineTo(x + 4, GROUND_Y - 9);
    ctx.stroke();
  }
  // Side walls.
  ctx.fillStyle = '#2c3a4d';
  ctx.fillRect(0, 0, WORLD.wallThickness, GROUND_Y);
  ctx.fillRect(VIEW.width - WORLD.wallThickness, 0, WORLD.wallThickness, GROUND_Y);
  // The challenge scoring pit.
  if (world.mode === 'challenge') {
    const pulse = 0.55 + 0.25 * Math.sin(world.timeSeconds * 4);
    ctx.fillStyle = `rgba(242,183,5,${pulse})`;
    ctx.fillRect(ZONE.x, ZONE.y, ZONE.w, ZONE.h);
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.strokeRect(ZONE.x, ZONE.y, ZONE.w, ZONE.h);
    ctx.fillStyle = '#241a00';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DROP ZONE', ZONE.x + ZONE.w / 2, ZONE.y + 26);
  }
  // Wind streaks.
  if (world.wind !== 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    const dir = world.wind;
    for (let i = 0; i < 8; i++) {
      const y = 120 + i * 52;
      const x = ((hash2(i, 13) * 1280 + world.timeSeconds * 260 * dir) % 1400 + 1400) % 1400 - 60;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 44 * dir, y);
      ctx.stroke();
    }
  }
}

function drawBody(ctx, body) {
  const mat = MATERIALS[body.material];
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  // Motion trail: a fading line through the last centres.
  if (body.trail.length > 2) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(body.trail[0].x - body.x, body.trail[0].y - body.y);
    for (const p of body.trail) ctx.lineTo(p.x - body.x, p.y - body.y);
    ctx.stroke();
  }
  if (body.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.fillStyle = mat.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = mat.dark;
    ctx.stroke();
    // Material texture.
    if (body.material === 'rubber') {
      ctx.beginPath();
      ctx.arc(-body.r * 0.3, -body.r * 0.3, body.r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = mat.light;
      ctx.fill();
    } else if (body.material === 'metal') {
      ctx.fillStyle = mat.light;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * body.r * 0.55, Math.sin(a) * body.r * 0.55, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (body.material === 'balloon') {
      ctx.beginPath();
      ctx.moveTo(0, body.r);
      ctx.quadraticCurveTo(8, body.r + 18, 0, body.r + 30);
      ctx.strokeStyle = '#f4f1e6';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-body.r * 0.35, -body.r * 0.35, body.r * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fill();
    } else if (body.material === 'bomb') {
      ctx.strokeStyle = '#c9a24a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -body.r);
      ctx.quadraticCurveTo(body.r * 0.4, -body.r - 12, body.r * 0.7, -body.r - 8);
      ctx.stroke();
      ctx.fillStyle = '#ff9a3d';
      ctx.beginPath();
      ctx.arc(body.r * 0.7, -body.r - 8, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f4f1e6';
      ctx.font = `bold ${Math.round(body.r)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 1);
    }
  } else {
    const w = body.w;
    const h = body.h;
    ctx.fillStyle = mat.color;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.lineWidth = 3;
    ctx.strokeStyle = mat.dark;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    if (body.material === 'wood') {
      ctx.strokeStyle = mat.dark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 4, 0);
      ctx.lineTo(w / 2 - 4, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 4, -h / 4);
      ctx.lineTo(w / 2 - 4, -h / 4);
      ctx.moveTo(-w / 2 + 4, h / 4);
      ctx.lineTo(w / 2 - 4, h / 4);
      ctx.stroke();
    } else if (body.material === 'gold') {
      ctx.fillStyle = '#fff3b0';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, 1);
    } else if (body.material === 'stone') {
      ctx.fillStyle = mat.light;
      ctx.fillRect(-w / 2 + 6, -h / 2 + 6, 8, 8);
      ctx.fillRect(w / 2 - 14, h / 2 - 14, 8, 8);
    }
  }
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const t of world.floatingTexts) {
    ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
    ctx.fillStyle = t.color;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

// ---- HUD and toolbar ----------------------------------------------------------

function drawTopBar(ctx, world, fps) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, VIEW.width, LAYOUT.topBarHeight);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('GRAVITY FORGE', 16, 24);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  const modeText = world.mode === 'challenge' ? 'CHALLENGE' : 'SANDBOX';
  ctx.fillText(modeText, 220, 24);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  if (world.mode === 'challenge') {
    ctx.fillText(`SCORE ${world.score}`, 560, 24);
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`★ ${world.targetsScored}/${world.targetsTotal}`, 700, 24);
    const mins = Math.floor(world.timeLeft / 60);
    const secs = Math.floor(world.timeLeft % 60);
    ctx.fillStyle = world.timeLeft < 15 ? PALETTE.danger : PALETTE.text;
    ctx.fillText(`⏱ ${mins}:${String(secs).padStart(2, '0')}`, 830, 24);
  } else {
    ctx.fillText(`SCORE ${world.score}`, 620, 24);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const grav = world.gravitySign > 0 ? '↓ gravity' : '↑ gravity';
  const wind = world.wind === 0 ? 'wind off' : world.wind > 0 ? 'wind →' : 'wind ←';
  const freeze = world.frozen ? 'FROZEN' : '';
  ctx.fillText(`${world.bodies.length} bodies  •  ${fps} FPS  •  ${grav}  •  ${wind} ${freeze}`, VIEW.width - 16, 24);
  ctx.textAlign = 'left';
}

function drawToolbar(ctx, world) {
  const barY = VIEW.height - LAYOUT.bottomBarHeight;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, barY, VIEW.width, LAYOUT.bottomBarHeight);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, barY, VIEW.width, 1);
  const layout = toolbarLayout();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const slot of layout.parts) {
    const selected = world.selectedPart === slot.index;
    ctx.fillStyle = selected ? 'rgba(242,183,5,0.35)' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.accent : PALETTE.panelEdge;
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    const mat = MATERIALS[slot.part.material];
    const cx = slot.x + slot.w / 2;
    const cy = slot.y + 22;
    ctx.fillStyle = mat.color;
    if (slot.part.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
    } else if (slot.part.shape === 'plank') {
      ctx.fillRect(cx - 22, cy - 4, 44, 8);
    } else {
      ctx.fillRect(cx - 13, cy - 13, 26, 26);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`${slot.part.key} ${mat.label}`, cx, slot.y + 46);
  }
  for (const btn of layout.tools) {
    const active = (btn.tool.id === world.activeTool)
      || (btn.tool.id === 'wind' && world.wind !== 0)
      || (btn.tool.id === 'freeze' && world.frozen);
    ctx.fillStyle = active ? 'rgba(242,183,5,0.35)' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.strokeStyle = active ? PALETTE.accent : PALETTE.panelEdge;
    ctx.lineWidth = active ? 3 : 1;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(btn.tool.label, btn.x + btn.w / 2, btn.y + 22);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(btn.tool.key ? `[${btn.tool.key}]` : 'drag', btn.x + btn.w / 2, btn.y + 44);
  }
  ctx.textAlign = 'left';
}

// ---- screens ------------------------------------------------------------------

function dim(ctx) {
  ctx.fillStyle = 'rgba(8, 12, 24, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle(ctx, world) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('GRAVITY FORGE', VIEW.width / 2, 190);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('A physics sandbox — build towers, flip gravity, blow them up.', VIEW.width / 2, 240);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Click a part, then click the sky to drop it. Drag bodies to throw them.', VIEW.width / 2, 272);
  ctx.fillText('Right-click erases. Keys 1–7 parts · G gravity · B blast · W wind · F freeze · H help', VIEW.width / 2, 298);
  for (const btn of titleButtons()) {
    ctx.fillStyle = btn.mode === 'challenge' ? '#8a5a00' : '#2e5d2a';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Challenge: knock the 3 golden targets into the pit before time runs out.', VIEW.width / 2, 560);
  ctx.fillText('Sandbox: free play, no timer, no score — just build and break.', VIEW.width / 2, 584);
}

function drawPaused(ctx, world) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, 300);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Space / P / Esc to resume · R reset · H help', VIEW.width / 2, 350);
}

function drawHelp(ctx, world) {
  dim(ctx);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', 340, 130);
  ctx.font = '17px system-ui, sans-serif';
  const lines = [
    'Spawn: pick a part (keys 1–7 or the toolbar), click the sky to drop it.',
    'Throw: drag any body with the mouse and let go — it keeps its speed.',
    'Blast: press B, then click anywhere to detonate an explosion.',
    'Erase: press E (or right-click) to remove a body. Golden targets stay.',
    'Gravity: press G to flip gravity — everything falls to the ceiling.',
    'Wind: press W to cycle wind off / right / left.',
    'Freeze: press F to stop the world, F again to resume.',
    'Challenge: knock the 3 golden ★ blocks into the glowing pit. Combo',
    '  bonuses stack when targets land within 3 seconds of each other.',
    'Pause: Space, P or Esc.  Reset: R.  Switch mode: M.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 340, 175 + i * 30));
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('H or Esc to close this help.', 340, 175 + lines.length * 30 + 10);
}

function drawEnd(ctx, world) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText(world.targetsScored >= world.targetsTotal ? 'TOWER TOPPLED!' : 'TIME UP!', VIEW.width / 2, 220);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`SCORE  ${world.score}`, VIEW.width / 2, 290);
  ctx.font = '44px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.accent;
  let stars = '';
  for (let i = 0; i < 3; i++) stars += i < world.stars ? '★' : '☆';
  ctx.fillText(stars, VIEW.width / 2, 350);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(`Targets in the pit: ${world.targetsScored} / ${world.targetsTotal}`, VIEW.width / 2, 400);
  ctx.fillStyle = '#2e5d2a';
  roundRect(ctx, VIEW.width / 2 - 130, 430, 260, 60, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('PLAY AGAIN', VIEW.width / 2, 461);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Enter or R to play again · M to switch mode', VIEW.width / 2, 520);
}

// ---- the frame ------------------------------------------------------------------

export function render(world, ctx, fps) {
  ctx.save();
  if (world.shake > 0.5) ctx.translate(world.shakeX, world.shakeY);
  drawSky(ctx, world);
  drawGround(ctx, world);
  for (const body of world.bodies) drawBody(ctx, body);
  drawParticles(ctx, world);
  ctx.restore();
  drawTopBar(ctx, world, fps);
  drawToolbar(ctx, world);
  // A short-lived message banner under the top bar.
  if (world.messageTimer > 0 && world.message) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(12,18,32,0.8)';
    const w = ctx.measureText(world.message).width + 40;
    roundRect(ctx, VIEW.width / 2 - w / 2, 56, w, 34, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '16px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(world.message, VIEW.width / 2, 74);
  }
  if (world.screen === 'title') drawTitle(ctx, world);
  else if (world.screen === 'paused') drawPaused(ctx, world);
  else if (world.screen === 'help') drawHelp(ctx, world);
  else if (world.screen === 'end') drawEnd(ctx, world);
}

