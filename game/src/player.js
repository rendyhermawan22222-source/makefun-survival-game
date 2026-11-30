// The survivor: movement, hunger, warmth, health, gathering and fighting.
// One job: the player entity and everything their body does each step.

import { PLAYER, ITEMS } from './config.js';
import { createInventory, addItem, countOf } from './inventory.js';
import { nearestNode, nearestStructure, nearWarmth, insideShelter } from './world.js';
import { darkness } from './daynight.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x, y: spawn.y,
    vx: 0, vy: 0,
    angle: 0,            // facing (mouse aim)
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    warmth: PLAYER.maxWarmth,
    maxHealth: PLAYER.maxHealth,
    maxHunger: PLAYER.maxHunger,
    maxWarmth: PLAYER.maxWarmth,
    inv: createInventory(),
    gather: null,        // { node, progress } while holding E
    attackCd: 0,
    swing: 0,            // swing animation timer
    swingAngle: 0,
    hurtFlash: 0,
    steps: 0,
    gatherSpeed: 1,      // perk multiplier
    damageBonus: 0,      // perk bonus
    speedMul: 1,         // perk multiplier
    warmthMul: 1,        // perk multiplier
    perks: new Set(),    // dawn boons chosen so far
    alive: true,
  };
}

// Weapon stats for the equipped tool (or bare hands when nothing is equipped).
export function weaponOf(player) {
  const tool = player.inv.tool;
  if (tool === 'axe') return { damage: 16, range: 66, cd: 0.5, name: 'Stone Axe' };
  if (tool === 'spear') return { damage: 22, range: 92, cd: 0.62, name: 'Bone Spear' };
  if (tool === 'bow') return { damage: 20, range: 340, cd: 0.55, name: 'Ash Bow', ranged: true };
  if (tool === 'lantern') return { damage: 8, range: 58, cd: 0.4, name: 'Ember Lantern' };
  if (tool === 'torch') return { damage: 10, range: 60, cd: 0.45, name: 'Torch' };
  return { damage: 8, range: 56, cd: 0.42, name: 'Fists' };
}

export function lightRadius(player) {
  const tool = player.inv.tool;
  if (tool === 'lantern') return 300;
  if (tool === 'torch') return 190;
  return 130;
}

function clampToWorld(p) {
  const m = 30;
  p.x = Math.max(m, Math.min(3600 - m, p.x));
  p.y = Math.max(m, Math.min(3600 - m, p.y));
}

// One simulation step. `input` carries keys + mouse; `game` carries world,
// creatures, clock, particles and the message log. Returns event strings.
export function updatePlayer(player, input, game, dt) {
  const events = [];
  if (!player.alive) return events;
  const { world, clock } = game;

  // Movement (WASD / arrows), normalised so diagonals are not faster.
  let mx = 0; let my = 0;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) my -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) my += 1;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) mx -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) mx += 1;
  const len = Math.hypot(mx, my) || 1;
  const speed = PLAYER.speed * player.speedMul * (input.keys.has('ShiftLeft') ? 1.25 : 1);
  player.vx = (mx / len) * speed * (mx || my ? 1 : 0);
  player.vy = (my / len) * speed * (mx || my ? 1 : 0);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  clampToWorld(player);
  player.steps += Math.hypot(player.vx, player.vy) * dt;

  // Aim follows the mouse.
  player.angle = Math.atan2(input.mouse.y - player.y, input.mouse.x - player.x);

  // Hunger always drains; at zero, the body eats itself.
  player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
  if (player.hunger <= 0) player.health -= 2.2 * dt;

  // Warmth: night and storms drain it; fire, torch and shelter restore it.
  const dark = darkness(clock);
  const warm = nearWarmth(world, player.x, player.y)
    || player.inv.tool === 'torch' || player.inv.tool === 'lantern';
  if (warm) player.warmth = Math.min(player.maxWarmth, player.warmth + 6 * dt);
  else {
    const drain = (PLAYER.warmthDrainDay + dark * PLAYER.warmthDrainNight * 2) * player.warmthMul;
    player.warmth = Math.max(0, player.warmth - drain * dt);
  }
  if (player.warmth <= 0) player.health -= 3 * dt;

  // A shelter heals a little while you rest inside it.
  if (insideShelter(world, player.x, player.y)) {
    player.health = Math.min(player.maxHealth, player.health + 2.5 * dt);
  }

  // Gathering: hold E near a node; the axe doubles the harvest speed.
  const node = nearestNode(world, player.x, player.y, PLAYER.gatherRange);
  if (input.keys.has('KeyE') && node) {
    if (!player.gather || player.gather.node !== node) player.gather = { node, progress: 0 };
    const rate = player.gatherSpeed * (player.inv.tool === 'axe' ? 2 : 1);
    player.gather.progress += dt / PLAYER.gatherTime * rate;
    if (player.gather.progress >= 1) {
      harvestNode(game, node);
      player.gather = null;
    }
  } else {
    player.gather = null;
  }

  // Timers.
  player.attackCd = Math.max(0, player.attackCd - dt);
  player.swing = Math.max(0, player.swing - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);

  if (player.health <= 0) {
    player.health = 0;
    player.alive = false;
    events.push('died');
  }
  return events;
}

// Take one harvest from a node: items into the bag, node weakens, particles fly.
export function harvestNode(game, node) {
  const def = { tree: 'wood', rock: 'stone', bush: 'berry', shroom: 'mushroom', grass: 'fiber', vent: 'shard', herbplant: 'herb', shellbed: 'shell', flintrock: 'flint', fishspot: 'fish' }[node.kind];
  const amount = { tree: 3, rock: 3, bush: 3, shroom: 2, grass: 2, vent: 2, herbplant: 2, shellbed: 2, flintrock: 2, fishspot: 2 }[node.kind] || 1;
  const left = addItem(game.player.inv, def, amount);
  node.hp -= 1;
  game.audio.chop();
  game.particles.push({ x: node.x, y: node.y, vx: (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 50, life: 0.6, max: 0.6, color: '#e8b25a', size: 4 });
  game.floats.push({ x: node.x, y: node.y - 20, text: `+${amount - left} ${ITEMS[def].name}`, life: 1, color: '#ffd98a' });
  if (left > 0) game.log('Your pack is full — that harvest spilled.');
  if (node.hp <= 0) {
    // The node is spent; it regrows elsewhere overnight (see main.js dawn step).
    game.world.nodes.splice(game.world.nodes.indexOf(node), 1);
    game.floats.push({ x: node.x, y: node.y - 40, text: 'Spent — it will regrow', life: 1.2, color: '#b0a898' });
  }
}

// Eat the best food in the pack (Q), or a specific item id.
export function eatItem(game, id) {
  const player = game.player;
  const inv = player.inv;
  const pick = id || bestFood(inv);
  if (!pick) { game.log('Nothing edible in your pack.'); return false; }
  const def = ITEMS[pick];
  if (!def.food && !def.heal) return false;
  if (!removeItemFromInv(inv, pick)) return false;
  if (def.food) player.hunger = Math.min(player.maxHunger, player.hunger + def.food);
  if (def.heal) player.health = Math.min(player.maxHealth, player.health + def.heal);
  game.audio.eat();
  game.floats.push({ x: player.x, y: player.y - 26, text: `+${def.food || 0} hunger`, life: 1, color: '#ffb36b' });
  game.log(`Ate ${def.name}.`);
  return true;
}

function removeItemFromInv(inv, id) {
  for (let i = 0; i < inv.slots.length; i += 1) {
    const s = inv.slots[i];
    if (s && s.id === id) {
      s.count -= 1;
      if (s.count <= 0) inv.slots[i] = null;
      return true;
    }
  }
  return false;
}

function bestFood(inv) {
  const order = ['meal', 'berry', 'fish', 'shell', 'mushroom'];
  for (const id of order) if (countOf(inv, id) > 0) return id;
  return null;
}

// Hurt the player; returns true when it kills them.
export function hurtPlayer(game, damage, from) {
  const player = game.player;
  if (!player.alive) return false;
  player.health -= damage;
  player.hurtFlash = 0.35;
  game.audio.hurt();
  game.floats.push({ x: player.x, y: player.y - 30, text: `-${damage}`, life: 0.9, color: '#ff6a5a' });
  if (from) game.log(`${from} hits you for ${damage}.`);
  if (player.health <= 0) {
    player.health = 0;
    player.alive = false;
    return true;
  }
  return false;
}
