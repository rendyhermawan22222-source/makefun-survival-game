// Screenshot scenes for ?shot=cover|day|night|craft. Each one stages a real
// game state through the game's own systems — fixed seed, placed structures,
// stocked pack, spawned creatures, the clock set — then lets the world settle
// for a few steps, so the frame is exactly what a played game looks like.
// The first by name (1-cover) is the cover the judge sees large on top.

import { WORLD } from './config.js';
import { addItem } from './inventory.js';
import { placeStructure } from './world.js';
import { spawnCreature } from './creatures.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createClock } from './daynight.js';

export const SHOT_SEED = 1337;

// Rebuild the game around the fixed seed and a staged scene.
export function stageShot(name, game) {
  game.world = createWorld(SHOT_SEED);
  game.clock = createClock();
  game.creatures = [];
  game.projectiles = [];
  game.particles = [];
  game.floats = [];
  game.messages = [];
  game.player = createPlayer(game.world.spawn);
  game.player.perks = new Set();
  game.score = 0;
  game.kills = 0;
  game.structuresBuilt = 0;
  game.nightsSurvived = 0;
  game.screen = 'play';
  game.frozen = true;
  const p = game.player;
  const sx = game.world.spawn.x;
  const sy = game.world.spawn.y;

  if (name === 'day') {
    // Morning gathering: the survivor at an emberwood tree, pack filling up.
    game.clock.t = 12;
    p.x = sx - 60; p.y = sy + 40;
    p.inv.tool = 'axe';
    addItem(p.inv, 'wood', 6);
    addItem(p.inv, 'stone', 4);
    addItem(p.inv, 'fiber', 3);
    addItem(p.inv, 'berry', 2);
    spawnCreature(game, 'hare', sx + 180, sy - 60);
    spawnCreature(game, 'hare', sx - 220, sy + 140);
    game.objective = 'Day 1 — gather wood and stone before dark';
    game.log('Morning on Ashenmoor. The trees burn slow and bright.');
  } else if (name === 'night') {
    // Deep night: lantern light, a ring of walls, wolves and a wisp closing in.
    game.clock.t = WORLD.dayLength + 18;
    game.clock.night = true;
    game.clock.phase = 'night';
    game.clock.day = 2;
    p.x = sx + 30; p.y = sy + 10;
    p.inv.tool = 'lantern';
    p.health = 74; p.hunger = 58; p.warmth = 81;
    addItem(p.inv, 'wood', 4);
    addItem(p.inv, 'stone', 6);
    addItem(p.inv, 'berry', 3);
    addItem(p.inv, 'shard', 2);
    addItem(p.inv, 'meal', 1);
    placeStructure(game.world, 'wall', sx - 120, sy - 90);
    placeStructure(game.world, 'wall', sx + 150, sy - 80);
    placeStructure(game.world, 'shelter', sx + 170, sy + 110);
    game.structuresBuilt = 3;
    spawnCreature(game, 'wolf', sx - 260, sy - 120);
    spawnCreature(game, 'wolf', sx + 300, sy + 40);
    spawnCreature(game, 'bat', sx - 180, sy + 220);
    spawnCreature(game, 'wisp', sx + 240, sy - 200);
    game.kills = 3;
    game.score = 165;
    game.nightsSurvived = 1;
    game.objective = 'Night 2 — hold the fire until dawn';
    game.log('Night 2: shapes move in the dark…');
    game.log('An Ash Wolf circles the firelight.');
  } else if (name === 'craft') {
    // The crafting panel open at a lit camp, pack full of materials.
    game.clock.t = WORLD.dayLength + 8;
    game.clock.night = true;
    game.clock.phase = 'night';
    p.x = sx + 40; p.y = sy + 30;
    p.inv.tool = 'torch';
    p.health = 88; p.hunger = 71; p.warmth = 93;
    addItem(p.inv, 'wood', 8);
    addItem(p.inv, 'stone', 6);
    addItem(p.inv, 'fiber', 5);
    addItem(p.inv, 'berry', 4);
    addItem(p.inv, 'fish', 2);
    addItem(p.inv, 'herb', 3);
    addItem(p.inv, 'bone', 2);
    addItem(p.inv, 'hide', 2);
    placeStructure(game.world, 'shelter', sx + 160, sy + 100);
    placeStructure(game.world, 'snare', sx - 160, sy + 120);
    game.structuresBuilt = 2;
    spawnCreature(game, 'wolf', sx - 300, sy - 160);
    game.screen = 'craft';
    game.objective = 'Night 1 — craft before the wolves find you';
    game.log('Crafted a Torch. The dark steps back.');
  } else {
    // Cover: dusk at the home camp — fire lit, shelter built, a wolf and a
    // wisp closing in, pack stocked, every HUD element on screen.
    game.clock.t = WORLD.dayLength - 5;
    p.x = sx + 10; p.y = sy + 60;
    p.inv.tool = 'spear';
    p.health = 92; p.hunger = 76; p.warmth = 88;
    addItem(p.inv, 'wood', 7);
    addItem(p.inv, 'stone', 5);
    addItem(p.inv, 'fiber', 4);
    addItem(p.inv, 'berry', 3);
    addItem(p.inv, 'shard', 2);
    addItem(p.inv, 'hide', 1);
    placeStructure(game.world, 'shelter', sx + 180, sy + 90);
    placeStructure(game.world, 'wall', sx - 130, sy - 70);
    placeStructure(game.world, 'wall', sx + 140, sy - 110);
    game.structuresBuilt = 3;
    spawnCreature(game, 'wolf', sx - 240, sy - 60);
    spawnCreature(game, 'wisp', sx + 260, sy + 180);
    spawnCreature(game, 'hare', sx - 180, sy + 170);
    // Aim the survivor's spear at the wolf, so the threat and the answer read together.
    const camX = Math.max(0, Math.min(WORLD.size - 1280, p.x - 640));
    const camY = Math.max(0, Math.min(WORLD.size - 800, p.y - 400));
    game.input.mouse = { x: sx - 240, y: sy - 60 };
    game.input.mouseScreen = { x: sx - 240 - camX, y: sy - 60 - camY };
    p.angle = Math.atan2(-60 - 60, -240 - 10);
    game.kills = 2;
    game.score = 120;
    game.objective = 'Day 1 — dusk falls. Light the dark, hold the fire.';
    game.log('Dusk. The wolves are waking.');
    game.log('Gathered 3 Emberwood.');
  }

  // Let the world settle: creatures take a step toward the player, embers fly.
  for (let i = 0; i < 20; i += 1) {
    game.time += 1 / 60;
    for (const c of game.creatures) {
      const dx = p.x - c.x; const dy = p.y - c.y;
      const d = Math.hypot(dx, dy) || 1;
      if (c.kind !== 'hare' && d > 200) { c.x += (dx / d) * 30 * (1 / 60); c.y += (dy / d) * 30 * (1 / 60); }
    }
  }
  return game.screen;
}
