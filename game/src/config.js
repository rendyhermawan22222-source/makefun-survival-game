// EMBERFALL — tuning, names and data tables for the survival game.
// One job: every number, name and recipe the rest of the game reads.

export const WORLD = {
  size: 3600,            // world is WORLD.size x WORLD.size px
  dayLength: 75,         // seconds of daylight
  nightLength: 48,       // seconds of night
  nightsToWin: 7,        // campaign goal: survive this many nights
  viewW: 1280,
  viewH: 800,
};

export const PLAYER = {
  radius: 16,
  speed: 205,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  hungerDrain: 0.55,     // per second while awake
  warmthDrainDay: 0.1,
  warmthDrainNight: 1.15,
  attackRange: 62,
  attackArc: 1.9,        // radians of the swing arc
  attackCooldown: 0.42,
  gatherRange: 64,
  gatherTime: 0.55,      // seconds of holding E per harvest
};

// Every gatherable / material / consumable in the game. `icon` picks the vector
// icon render.js draws; `food`/`heal`/`warm` are what eating it does.
export const ITEMS = {
  wood:   { name: 'Emberwood',   icon: 'wood',   desc: 'Burns hot. Builds shelter.' },
  stone:  { name: 'Basalt',      icon: 'stone',  desc: 'Hard volcanic rock.' },
  fiber:  { name: 'Ashfiber',    icon: 'fiber',  desc: 'Tough grey grass fibre.' },
  berry:  { name: 'Cinderberry', icon: 'berry',  food: 14, desc: 'Sweet, faintly warm.' },
  mushroom:{ name: 'Glowcap',    icon: 'mushroom', food: 9, heal: 4, desc: 'Glows faint blue. Mildly healing.' },
  fish:   { name: 'Ashfish',     icon: 'fish',   desc: 'Pale fish from the black shore.' },
  shard:  { name: 'Ember Shard', icon: 'shard',  desc: 'A chip of living fire.' },
  hide:   { name: 'Hare Hide',   icon: 'hide',   desc: 'Soft, warm pelt.' },
  bone:   { name: 'Wolf Bone',   icon: 'bone',   desc: 'Sharp, light, strong.' },
  herb:   { name: 'Sootheleaf',  icon: 'herb',   desc: 'Bitter healing leaf.' },
  shell:  { name: 'Cindermussel',icon: 'shell',  food: 11, desc: 'Chewy shore mussel.' },
  flint:  { name: 'Flint',       icon: 'flint',  desc: 'Sparks on stone. Cuts well.' },
  meat:   { name: 'Hare Meat',   icon: 'meat',   desc: 'Raw. Cook it by the fire.' },
  // crafted goods (also inventory items)
  torch:  { name: 'Torch',       icon: 'torch',  desc: 'Light + warmth in hand.' },
  axe:    { name: 'Stone Axe',   icon: 'axe',    desc: 'Fells trees. A weapon too.' },
  spear:  { name: 'Bone Spear',  icon: 'spear',  desc: 'Long reach, hard thrust.' },
  bow:    { name: 'Ash Bow',     icon: 'bow',    desc: 'Looses arrows at range.' },
  meal:   { name: 'Ember Meal',  icon: 'meal',   food: 42, heal: 12, desc: 'Cooked fish and berries.' },
  poultice:{ name: 'Poultice',   icon: 'poultice', heal: 35, desc: 'Herb and hide, pressed.' },
  lantern:{ name: 'Ember Lantern',icon: 'lantern',desc: 'A shard caged in glass-light.' },
  bedroll:{ name: 'Bedroll',     icon: 'bedroll',desc: 'Sleep anywhere, heal a little.' },
  snare:  { name: 'Snare',       icon: 'snare',  desc: 'Catches hares while you work.' },
  arrow:  { name: 'Arrow',       icon: 'arrow',  desc: 'For the ash bow.' },
};

// Crafting recipes. `build` recipes place a structure in the world instead of
// entering the inventory. `tool` recipes equip a weapon/tool.
export const RECIPES = [
  { id: 'torch',   name: 'Torch',        cost: { wood: 1, fiber: 1 }, kind: 'tool',   tip: 'Light + warmth. Night is kinder with one.' },
  { id: 'axe',     name: 'Stone Axe',    cost: { stone: 2, wood: 1 }, kind: 'tool',   tip: 'Gather wood twice as fast. Hits harder.' },
  { id: 'spear',   name: 'Bone Spear',   cost: { bone: 2, wood: 1 },  kind: 'tool',   tip: 'Longest reach. Keeps wolves at arm\u2019s length.' },
  { id: 'bow',     name: 'Ash Bow',      cost: { wood: 2, fiber: 2 }, kind: 'tool',   tip: 'Shoot from afar. Needs arrows.' },
  { id: 'arrow',   name: 'Arrows x5',    cost: { wood: 1, flint: 1 }, kind: 'make',   count: 5, tip: 'Five flint-tipped arrows.' },
  { id: 'meal',    name: 'Ember Meal',   cost: { fish: 1, berry: 2 }, kind: 'make',   tip: 'Cooked food. Restores 42 hunger, 12 health.' },
  { id: 'poultice',name: 'Poultice',     cost: { herb: 2, hide: 1 },  kind: 'make',   tip: 'Restores 35 health. Press 4 to use.' },
  { id: 'lantern', name: 'Ember Lantern',cost: { shard: 2, fiber: 1 },kind: 'tool',   tip: 'Wide light. Wisps will not come near it.' },
  { id: 'bedroll', name: 'Bedroll',      cost: { hide: 2, fiber: 2 }, kind: 'tool',   tip: 'Sleep anywhere. Heals through the night.' },
  { id: 'snare',   name: 'Snare',        cost: { fiber: 2, wood: 1 }, kind: 'build',  tip: 'Catches a hare overnight. Check it at dawn.' },
  { id: 'campfire',name: 'Campfire',     cost: { wood: 3, stone: 2 }, kind: 'build',  tip: 'Warmth, light, and cooked meals. Burns wood.' },
  { id: 'shelter', name: 'Ash Shelter',  cost: { wood: 5, fiber: 3 }, kind: 'build',  tip: 'Sleep inside to heal. Walls keep the cold out.' },
  { id: 'wall',    name: 'Stone Wall',   cost: { stone: 4 },          kind: 'build',  tip: 'Blocks wolves. Build a ring around your fire.' },
];

// Placed structures in the world.
export const STRUCTURES = {
  campfire: { name: 'Campfire', radius: 26, light: 260, hp: 120 },
  shelter:  { name: 'Ash Shelter', radius: 40, light: 60, hp: 200 },
  wall:     { name: 'Stone Wall', radius: 20, light: 0, hp: 160 },
  snare:    { name: 'Snare', radius: 14, light: 0, hp: 40 },
};

// Named creature threats. `tell` is the telegraphed wind-up before an attack.
export const CREATURES = {
  hare:  { name: 'Ash Hare',   hp: 12, speed: 150, damage: 0,  radius: 11, xp: 0,  prey: true,  color: '#cbb59a', tell: 0,    loot: ['meat', 'hide'] },
  wolf:  { name: 'Ash Wolf',   hp: 42, speed: 168, damage: 11, radius: 17, xp: 10, color: '#8a7f74', tell: 0.45, loot: ['bone', 'hide'] },
  bat:   { name: 'Cinder Bat', hp: 24, speed: 225, damage: 7,  radius: 13, xp: 10, color: '#5d4a63', tell: 0.3,  loot: ['bone'] },
  wisp:  { name: 'Ember Wisp', hp: 30, speed: 95,  damage: 9,  radius: 14, xp: 15, color: '#ff9a3c', tell: 0.7,  loot: ['shard', 'shard'] },
  maw:   { name: 'Night Maw',  hp: 320,speed: 118, damage: 22, radius: 34, xp: 100,color: '#3a2b3d', tell: 0.8,  loot: ['shard', 'shard', 'shard', 'bone'] },
};

// One perk offered at each dawn (choose one of three). Spending the night well
// earns the choice; the choice shapes the run.
export const PERKS = [
  { id: 'sturdy',   name: 'Ironhide',    desc: '+25 max health, heal 25 now.' },
  { id: 'forager',  name: 'Forager\u2019s Eye', desc: 'Gather twice as fast from now on.' },
  { id: 'emberborn',name: 'Emberborn',   desc: 'Warmth drains half as fast at night.' },
  { id: 'sharpshooter', name: 'Sharpshooter', desc: 'Attacks deal +6 damage.' },
  { id: 'bigbelly', name: 'Deep Stores', desc: '+30 max hunger. Eat a full meal now.' },
  { id: 'swift',    name: 'Ash Runner',  desc: 'Move 15% faster.' },
  { id: 'trapper',  name: 'Trapper',     desc: 'Snares catch twice as often. +2 snares.' },
  { id: 'kindler',  name: 'Kindler',     desc: 'Campfires burn twice as long.' },
];

export const BIOMES = [
  { id: 'meadow', name: 'Ashen Meadow', ground: '#5a4e3d', patch: '#6b5f45', edge: '#7d7155' },
  { id: 'wood',   name: 'Emberwood',    ground: '#4d3f31', patch: '#5d4a36', edge: '#6e573c' },
  { id: 'shore',  name: 'Cinder Shore', ground: '#4a454e', patch: '#574f5c', edge: '#6a6076' },
];

// Resource nodes the player gathers from. `biome` limits where they spawn.
export const NODES = {
  tree:     { name: 'Emberwood Tree', yields: 'wood',  amount: 3, hp: 3, biomes: ['meadow', 'wood'], color: '#7a4a26' },
  rock:     { name: 'Basalt Rock',    yields: 'stone', amount: 3, hp: 3, biomes: ['meadow', 'wood', 'shore'], color: '#8d8d94' },
  bush:     { name: 'Cinderberry Bush', yields: 'berry', amount: 3, hp: 2, biomes: ['meadow'], color: '#a03a4a' },
  shroom:   { name: 'Glowcap Patch',  yields: 'mushroom', amount: 2, hp: 2, biomes: ['wood'], color: '#5a7fb0' },
  grass:    { name: 'Ashfiber Grass', yields: 'fiber', amount: 2, hp: 1, biomes: ['meadow', 'shore'], color: '#9a9a6a' },
  vent:     { name: 'Ember Vent',     yields: 'shard', amount: 2, hp: 2, biomes: ['wood', 'shore'], color: '#ff7a2a' },
  herbplant:{ name: 'Sootheleaf',     yields: 'herb',  amount: 2, hp: 1, biomes: ['meadow', 'wood'], color: '#6aa86a' },
  shellbed: { name: 'Mussel Bed',     yields: 'shell', amount: 2, hp: 1, biomes: ['shore'], color: '#c98a9a' },
  flintrock:{ name: 'Flint Stone',    yields: 'flint', amount: 2, hp: 2, biomes: ['shore', 'meadow'], color: '#4a4a52' },
  fishspot: { name: 'Fishing Hole',   yields: 'fish',  amount: 2, hp: 2, biomes: ['shore'], color: '#3a6a8a' },
};

export const WEATHER = {
  clear:  { name: 'Clear',  ash: 0.15 },
  ashfall:{ name: 'Ashfall', ash: 0.8 },
  storm:  { name: 'Ember Storm', ash: 1.6 },
};
