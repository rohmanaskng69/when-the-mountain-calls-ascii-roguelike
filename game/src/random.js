// When the Mountain Calls — random.js
// Seeded RNG only. One stream per concern (layout, spawns, combat) so a
// loot roll never shifts the map. Never Math.random() for gameplay.

/** mulberry32 — small, fast, good enough for games. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One independent stream per concern, derived from the run seed.
 * `streams` names the concerns; each gets its own mulberry32.
 */
export function createRandom(seed, streams = ['layout', 'spawn', 'combat']) {
  const out = {};
  for (let i = 0; i < streams.length; i += 1) {
    out[streams[i]] = mulberry32((seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0);
  }
  return out;
}

/** Integer in [min, max] from a stream. */
export function int(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element from an array with a stream. */
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}
