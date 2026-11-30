// Seeded randomness for EMBERFALL: one small RNG plus value noise so a seed
// always grows the same island. No other file rolls its own randomness.

// mulberry32: a tiny, fast, seedable PRNG.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth 2D value noise on a coarse grid, for terrain patches and ash drifts.
export function makeNoise(seed) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const grid = new Float32Array(64 * 64);
  for (let i = 0; i < grid.length; i += 1) grid[i] = rng();
  const smooth = (t) => t * t * (3 - 2 * t);
  return function noise(x, y) {
    const gx = Math.floor(x); const gy = Math.floor(y);
    const fx = smooth(x - gx); const fy = smooth(y - gy);
    const at = (ix, iy) => grid[((iy & 63) * 64 + (ix & 63)) >>> 0];
    const a = at(gx, gy); const b = at(gx + 1, gy);
    const c = at(gx, gy + 1); const d = at(gx + 1, gy + 1);
    return (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy);
  };
}

// Pick `count` distinct elements from `list` using `rng` (Fisher-Yates draw).
export function pickSome(rng, list, count) {
  const copy = list.slice();
  const out = [];
  while (copy.length > 0 && out.length < count) {
    out.push(copy.splice(Math.floor(rng() * copy.length), 1)[0]);
  }
  return out;
}

// A short random seed from the clock, for real runs. Screenshots use a fixed one.
export function freshSeed() {
  return (Math.random() * 0xffffffff) >>> 0;
}
