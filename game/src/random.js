// random.js — a tiny seeded random number generator (mulberry32) plus the
// helpers the world and the screenshots use. Everything random in the game
// comes from an instance of this, so a fixed seed replays the same scene.
export function createRng(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    // Float in [min, max).
    range(min, max) { return min + (max - min) * next(); },
    // Integer in [min, max] inclusive.
    int(min, max) { return Math.floor(min + (max - min + 1) * next()); },
    // Pick one element of an array.
    pick(list) { return list[Math.floor(next() * list.length)]; },
    // True with the given probability.
    chance(p) { return next() < p; },
  };
}

// Shuffle a copy of an array with the seeded RNG (Fisher-Yates), so a
// shuffled spawn order is reproducible from the same seed.
export function seededShuffle(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function hash2(index, salt) {
  let h = (index * 374761393 + salt * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
