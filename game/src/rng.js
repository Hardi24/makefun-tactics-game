// A tiny seeded random source so a battle can be replayed exactly.
// The whole generator is one 32-bit word kept inside the game state.

export function makeRng(seed) {
  return { word: (seed >>> 0) || 0x9e3779b9 };
}

export function nextFloat(rng) {
  let w = rng.word | 0;
  w = (w + 0x6d2b79f5) | 0;
  let t = Math.imul(w ^ (w >>> 15), 1 | w);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  rng.word = w;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function nextInt(rng, low, high) {
  return low + Math.floor(nextFloat(rng) * (high - low + 1));
}

export function chance(rng, percent) {
  return nextFloat(rng) * 100 < percent;
}

// Stable hash of a tile coordinate, used to scatter decoration the same
// way on every frame without storing it anywhere.
export function tileHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
