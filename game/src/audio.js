// audio.js — every sound is synthesised with WebAudio: no audio files, no
// network. Short envelopes over oscillators and filtered noise make the
// thuds, clinks, pops and booms the physics produces.
export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
    enabled: true,
  };
  return audio;
}

// Create (or resume) the AudioContext. Browsers only allow this after a user
// gesture, so the input layer calls it on the first pointer or key event.
export function ensureAudio(audio) {
  if (!audio.enabled) return false;
  if (!audio.ctx) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.35;
      audio.master.connect(audio.ctx.destination);
    } catch {
      audio.enabled = false;
      return false;
    }
  }
  if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
  return true;
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(audio, dur, vol, filterFreq, type) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
  const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.ctx.createBufferSource();
  src.buffer = buffer;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = type || 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  src.start(t);
}

// A wooden/metal thud whose pitch follows the impact strength.
export function playThud(audio, strength, material) {
  if (!ensureAudio(audio)) return;
  const base = material === 'metal' ? 320 : material === 'rubber' ? 160 : 130;
  tone(audio, base + strength * 60, 0.12, 'sine', 0.25 + strength * 0.5, base * 0.5);
  noiseBurst(audio, 0.08, 0.12 + strength * 0.25, 900, 'lowpass');
  if (material === 'metal') tone(audio, 1250, 0.18, 'triangle', 0.08, 900);
}

// A balloon popping: a short high blip.
export function playPop(audio) {
  if (!ensureAudio(audio)) return;
  tone(audio, 700, 0.09, 'square', 0.22, 180);
  noiseBurst(audio, 0.06, 0.2, 3200, 'highpass');
}

// A big explosion: low sine drop plus a long noise burst.
export function playBoom(audio, strength) {
  if (!ensureAudio(audio)) return;
  tone(audio, 90, 0.7, 'sine', 0.6 * strength + 0.2, 32);
  noiseBurst(audio, 0.55, 0.5 * strength + 0.15, 420, 'lowpass');
  tone(audio, 55, 0.5, 'triangle', 0.25, 28);
}

// A UI click.
export function playClick(audio) {
  if (!ensureAudio(audio)) return;
  tone(audio, 880, 0.06, 'sine', 0.15, 660);
}

// A rising chime when a challenge target scores.
export function playScore(audio, combo) {
  if (!ensureAudio(audio)) return;
  const base = 520 + combo * 60;
  tone(audio, base, 0.14, 'sine', 0.22, base);
  setTimeout(() => tone(audio, base * 1.5, 0.2, 'sine', 0.22, base * 1.5), 90);
}

// A whoosh when gravity flips.
export function playFlip(audio) {
  if (!ensureAudio(audio)) return;
  noiseBurst(audio, 0.35, 0.25, 1400, 'bandpass');
  tone(audio, 240, 0.3, 'sine', 0.12, 520);
}

// Drain the world's impact list and play one sound per impact, capped so a
// chaotic collapse never becomes a wall of noise.
export function drainImpacts(audio, world) {
  if (!audio.ctx || audio.muted) { world.impacts.length = 0; return; }
  const list = world.impacts.splice(0, world.impacts.length);
  let played = 0;
  for (const hit of list) {
    if (played >= 4) break;
    if (hit.kind === 'boom') { playBoom(audio, hit.strength); played++; }
    else if (hit.kind === 'score') { playScore(audio, world.combo); played++; }
    else if (hit.kind === 'flip') { playFlip(audio); played++; }
    else if (hit.strength > 0.18) { playThud(audio, hit.strength, hit.material || 'wood'); played++; }
  }
}

