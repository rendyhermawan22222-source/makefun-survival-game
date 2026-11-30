// The island of Ashenmoor: biomes, resource nodes, weather and structures.
// One job: build the world, answer "what is at this point", and hold the things
// the player gathers from and builds on.

import { WORLD, NODES, BIOMES, STRUCTURES, WEATHER } from './config.js';
import { makeRng, makeNoise } from './random.js';

// Biome map: three rough regions — meadow west, emberwood centre, shore east —
// with wobbly borders from the noise field, so the island reads as one place.
export function biomeAt(world, x, y) {
  const wobble = (world.noise(x / 420, y / 420) - 0.5) * 520;
  const shoreLine = WORLD.size * 0.68 + wobble;
  const woodLine = WORLD.size * 0.34 + wobble * 0.7;
  if (x > shoreLine) return 'shore';
  if (x > woodLine) return 'wood';
  return 'meadow';
}

export function biomeDef(id) {
  return BIOMES.find((b) => b.id === id) || BIOMES[0];
}

function scatter(rng, count, margin) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    pts.push({
      x: margin + rng() * (WORLD.size - margin * 2),
      y: margin + rng() * (WORLD.size - margin * 2),
    });
  }
  return pts;
}

// Build a fresh world: nodes, decorative props, a starting camp clearing.
export function createWorld(seed) {
  const rng = makeRng(seed);
  const noise = makeNoise(seed);
  const world = {
    seed,
    rng,
    noise,
    nodes: [],
    props: [],
    structures: [],
    drops: [],
    weather: 'clear',
    weatherTimer: 40 + rng() * 60,
    ash: [],
  };
  // Resource nodes, spread by biome.
  const nodeKinds = Object.keys(NODES);
  for (const kind of nodeKinds) {
    const def = NODES[kind];
    const want = kind === 'tree' ? 90 : kind === 'rock' ? 70 : 34;
    let placed = 0;
    let tries = 0;
    while (placed < want && tries < want * 12) {
      tries += 1;
      const x = 120 + rng() * (WORLD.size - 240);
      const y = 120 + rng() * (WORLD.size - 240);
      if (!def.biomes.includes(biomeAt(world, x, y))) continue;
      if (world.nodes.some((n) => (n.x - x) ** 2 + (n.y - y) ** 2 < 130 * 130)) continue;
      world.nodes.push({ kind, x, y, hp: def.hp, maxHp: def.hp, phase: rng() * Math.PI * 2 });
      placed += 1;
    }
  }
  // Decorative props: dead trees, ember flowers, bones, pebbles.
  for (const p of scatter(rng, 420, 60)) {
    const b = biomeAt(world, p.x, p.y);
    const roll = rng();
    world.props.push({
      x: p.x, y: p.y,
      kind: roll < 0.4 ? 'deadwood' : roll < 0.7 ? 'emberflower' : roll < 0.88 ? 'bones' : 'pebble',
      s: 0.7 + rng() * 0.9,
      biome: b,
    });
  }
  // Starting clearing near the centre-west: a campfire and a few nodes close by.
  const cx = WORLD.size * 0.30; const cy = WORLD.size * 0.5;
  world.spawn = { x: cx, y: cy };
  world.structures.push({ type: 'campfire', x: cx + 70, y: cy - 40, hp: STRUCTURES.campfire.hp, fuel: 9999, lit: true });
  for (const [kind, dx, dy] of [['tree', -90, -120], ['tree', 130, 90], ['rock', -140, 80], ['bush', 90, -140], ['grass', -60, 150]]) {
    world.nodes.push({ kind, x: cx + dx, y: cy + dy, hp: NODES[kind].hp, maxHp: NODES[kind].hp, phase: rng() * Math.PI * 2 });
  }
  // Ash motes drifting in the wind, recycled forever.
  for (let i = 0; i < 130; i += 1) {
    world.ash.push({ x: rng() * WORLD.size, y: rng() * WORLD.size, s: 0.6 + rng() * 1.8, v: 12 + rng() * 30, ember: rng() < 0.25 });
  }
  return world;
}

// The nearest gatherable node within `range` of (x, y), or null.
export function nearestNode(world, x, y, range) {
  let best = null; let bestD = range * range;
  for (const n of world.nodes) {
    const d = (n.x - x) ** 2 + (n.y - y) ** 2;
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

// The nearest structure within `range` of (x, y), or null.
export function nearestStructure(world, x, y, range) {
  let best = null; let bestD = range * range;
  for (const s of world.structures) {
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

// True when the point is warm: near a lit campfire, a torch-carrying player
// is handled by the caller, a lantern counts too.
export function nearWarmth(world, x, y) {
  for (const s of world.structures) {
    if (s.type === 'campfire' && s.lit) {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < 240) return true;
    }
    if (s.type === 'shelter') {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < 90) return true;
    }
  }
  return false;
}

// True when the point is inside a shelter (healing, safe-ish).
export function insideShelter(world, x, y) {
  for (const s of world.structures) {
    if (s.type === 'shelter' && Math.hypot(s.x - x, s.y - y) < 70) return true;
  }
  return false;
}

// Place a structure; returns the structure or null when blocked.
export function placeStructure(world, type, x, y) {
  const def = STRUCTURES[type];
  if (!def) return null;
  const s = { type, x, y, hp: def.hp, fuel: type === 'campfire' ? 100 : 0, lit: type === 'campfire', caught: false };
  world.structures.push(s);
  return s;
}

// Roll the weather forward; returns a message when it changes, else null.
export function updateWeather(world, dt, log) {
  world.weatherTimer -= dt;
  if (world.weatherTimer > 0) return null;
  const roll = world.rng();
  const next = roll < 0.55 ? 'clear' : roll < 0.85 ? 'ashfall' : 'storm';
  world.weather = next;
  world.weatherTimer = 45 + world.rng() * 75;
  const msg = next === 'storm'
    ? 'An EMBER STORM rolls in — ash stings, wisps love it.'
    : next === 'ashfall' ? 'Ashfall thickens. The sky turns grey-gold.' : 'The sky clears. Embers drift lazily.';
  if (log) log(msg);
  return msg;
}

export function weatherDef(world) {
  return WEATHER[world.weather] || WEATHER.clear;
}
