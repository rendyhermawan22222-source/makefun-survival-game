// Crafting and building: recipes, costs, and placing structures in the world.
// One job: turn gathered materials into tools, food, medicine and shelter.

import { RECIPES, STRUCTURES, ITEMS } from './config.js';
import { hasCost, payCost, addItem, countOf } from './inventory.js';
import { placeStructure } from './world.js';

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id);
}

export function canCraft(inv, recipe) {
  return hasCost(inv, recipe.cost);
}

// Craft (or place) a recipe. Returns a message for the log, or null on failure.
export function craft(game, recipeId) {
  const recipe = recipeById(recipeId);
  if (!recipe) return null;
  const player = game.player;
  const inv = player.inv;
  if (!canCraft(inv, recipe)) {
    game.log(`Need ${costText(recipe.cost)} for ${recipe.name}.`);
    game.audio.deny();
    return null;
  }
  payCost(inv, recipe.cost);
  if (recipe.kind === 'build') {
    // Structures rise just in front of the player, facing their aim.
    const ax = Math.cos(player.angle); const ay = Math.sin(player.angle);
    const dist = recipe.id === 'shelter' ? 64 : 52;
    const s = placeStructure(game.world, recipe.id, player.x + ax * dist, player.y + ay * dist);
    if (!s) return null;
    game.score += 15;
    game.structuresBuilt += 1;
    game.audio.build();
    game.log(`${recipe.name} built! ${STRUCTURES[recipe.id].name} stands ready.`);
    game.floats.push({ x: s.x, y: s.y - 30, text: `${recipe.name} built!`, life: 1.2, color: '#a8e6a1' });
    return recipe.name;
  }
  if (recipe.kind === 'tool') {
    inv.tool = recipe.id;
    game.audio.craft();
    game.log(`${recipe.name} crafted and equipped.`);
    return recipe.name;
  }
  const made = recipe.count || 1;
  addItem(inv, recipe.id, made);
  game.audio.craft();
  game.log(`${recipe.name}${made > 1 ? ` x${made}` : ''} crafted.`);
  return recipe.name;
}

export function costText(cost) {
  return Object.entries(cost).map(([id, n]) => `${n} ${ITEMS[id].name}`).join(', ');
}

// Feed a campfire one wood: it burns longer. Returns true when fed.
export function feedFire(game, fire) {
  const inv = game.player.inv;
  if (countOf(inv, 'wood') < 1) { game.log('No wood to feed the fire.'); return false; }
  payCost(inv, { wood: 1 });
  fire.fuel = Math.min(300, fire.fuel + 60);
  fire.lit = true;
  game.audio.feed();
  game.log('The fire drinks the wood and roars higher.');
  return true;
}

// Check snares at dawn: each may hold a hare.
export function checkSnares(game) {
  let caught = 0;
  for (const s of game.world.structures) {
    if (s.type !== 'snare') continue;
    const chance = game.player.perks.has('trapper') ? 0.8 : 0.45;
    if (Math.random() < chance) {
      caught += 1;
      game.world.drops.push({ id: 'meat', x: s.x + 14, y: s.y + 10, bob: 0 });
      game.world.drops.push({ id: 'hide', x: s.x - 14, y: s.y + 12, bob: 0 });
      game.world.structures.splice(game.world.structures.indexOf(s), 1);
      game.log('A snare caught a hare overnight! Meat and hide lie by the trap.');
    }
  }
  if (caught > 0) game.score += caught * 10;
  return caught;
}
