// A small seeded random source (mulberry32): the same seed grows the same wild, every time,
// which is what lets the screenshot scenes be staged exactly and a run be replayed.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random float in [min, max). */
export function range(rand, min, max) {
  return min + rand() * (max - min);
}

/** A random integer in [min, max]. */
export function intRange(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}
