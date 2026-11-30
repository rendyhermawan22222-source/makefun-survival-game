// EMBERFALL — survive 7 nights on Ashenmoor.
// The game loop: input, simulation, rendering. One job: own the game state
// and run it, frame by frame, from the title screen to the seventh dawn.

import { WORLD, PERKS, CREATURES, NODES } from './config.js';
import { freshSeed } from './random.js';
import { createWorld, biomeAt, updateWeather, nearestStructure } from './world.js';
import { createClock, updateClock, darkness } from './daynight.js';
import { createPlayer, updatePlayer, weaponOf, eatItem, hurtPlayer, lightRadius } from './player.js';
import { addItem, countOf, removeItem } from './inventory.js';
import { craft, feedFire, checkSnares } from './crafting.js';
import { spawnNight, spawnHares, updateCreatures, damageCreature } from './creatures.js';
import { createAudio } from './audio.js';
import { drawGame } from './render.js';
import { drawHUD, drawCraftPanel, drawPerkChoice, drawTitle, drawEnd } from './hud.js';
import { stageShot } from './shots.js';
import { pickSome } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD.viewW;
canvas.height = WORLD.viewH;

// ---- game state ----

function newGame(seed) {
  const world = createWorld(seed);
  const game = {
    seed,
    world,
    clock: createClock(),
    player: createPlayer(world.spawn),
    creatures: [],
    projectiles: [],
    particles: [],
    floats: [],
    messages: [],
    score: 0,
    kills: 0,
    structuresBuilt: 0,
    nightsSurvived: 0,
    time: 0,
    screen: 'title',      // title | play | craft | perk | over | win
    frozen: false,
    endless: false,
    objective: 'Day 1 — gather wood and stone before dark',
    biomeName: 'Ashen Meadow',
    perkOptions: [],
    craftRows: [],
    perkRows: [],
    audio: createAudio(),
    input: {
      keys: new Set(),
      mouse: { x: world.spawn.x, y: world.spawn.y },
      mouseScreen: { x: WORLD.viewW / 2, y: WORLD.viewH / 2 },
      clicked: false,
    },
  };
  game.log = (text) => {
    game.messages.push({ text, life: 6 });
    if (game.messages.length > 5) game.messages.shift();
  };
  return game;
}

let game = newGame(freshSeed());
spawnHares(game, 5);
game.log('You wake on Ashenmoor, an island that burns slow. Survive 7 nights.');

// ---- input ----

const camOf = () => {
  const p = game.player;
  return {
    x: Math.max(0, Math.min(WORLD.size - WORLD.viewW, p.x - WORLD.viewW / 2)),
    y: Math.max(0, Math.min(WORLD.size - WORLD.viewH, p.y - WORLD.viewH / 2)),
  };
};

function updateMouse(e) {
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
  game.input.mouseScreen = { x: sx, y: sy };
  const cam = camOf();
  game.input.mouse = { x: sx + cam.x, y: sy + cam.y };
}

window.addEventListener('mousemove', updateMouse);
window.addEventListener('mousedown', (e) => {
  updateMouse(e);
  game.audio.ensure();
  if (game.screen === 'title') { startPlay(); return; }
  if (game.screen === 'over' || game.screen === 'win') return;
  if (game.screen === 'perk') { clickPerk(e); return; }
  if (game.screen === 'craft') { clickCraft(e); return; }
  if (game.screen === 'play') attack();
});
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  game.audio.ensure();
  game.input.keys.add(e.code);
  if (e.code === 'KeyM') {
    const muted = game.audio.toggleMute();
    game.log(muted ? 'Sound muted.' : 'Sound on.');
  }
  if (game.screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) { startPlay(); return; }
  if ((game.screen === 'over' || game.screen === 'win') && e.code === 'KeyR') { restart(); return; }
  if (game.screen === 'win' && e.code === 'KeyC') { continueEndless(); return; }
  if (game.screen !== 'play' && game.screen !== 'craft') return;
  if (e.code === 'KeyC') {
    game.screen = game.screen === 'craft' ? 'play' : 'craft';
    game.audio.pickup();
  }
  if (e.code === 'Escape' && game.screen === 'craft') game.screen = 'play';
  if (e.code === 'KeyQ' && game.screen === 'play') eatItem(game);
  if (e.code === 'KeyF' && game.screen === 'play') feedNearestFire();
  if (e.code.startsWith('Digit')) {
    const n = Number(e.code.slice(5));
    if (n >= 1 && n <= 8) {
      game.player.inv.selected = n - 1;
      useSelected();
    }
  }
});
window.addEventListener('keyup', (e) => game.input.keys.delete(e.code));
window.addEventListener('blur', () => game.input.keys.clear());

function startPlay() {
  game.audio.ensure();
  game.screen = 'play';
  game.log('Day 1. Gather wood, stone and food — night comes fast.');
}

function restart() {
  game = newGame(freshSeed());
  spawnHares(game, 5);
  game.screen = 'play';
  game.log('A new dawn on Ashenmoor. This time, build sooner.');
}

function continueEndless() {
  game.endless = true;
  game.screen = 'play';
  game.log('Endless mode: the island never stops. How long can you last?');
}

// ---- actions ----

function attack() {
  const p = game.player;
  if (!p.alive || p.attackCd > 0) return;
  const w = weaponOf(p);
  p.attackCd = w.cd;
  p.swing = 0.25;
  p.swingAngle = p.angle;
  if (w.ranged) {
    if (countOf(p.inv, 'arrow') <= 0) {
      game.log('No arrows! Craft some (1 wood + 1 flint = 5 arrows).');
      game.audio.deny();
      return;
    }
    removeItem(p.inv, 'arrow', 1);
    game.projectiles.push({
      x: p.x + Math.cos(p.angle) * 20, y: p.y + Math.sin(p.angle) * 20,
      vx: Math.cos(p.angle) * 520, vy: Math.sin(p.angle) * 520,
      life: 1.1, damage: w.damage + p.damageBonus, hostile: false, color: '#e8dcc8', size: 4,
    });
    game.audio.shoot();
    return;
  }
  game.audio.hit();
  // Melee arc: everything in range and inside the swing arc takes the hit.
  let hitAny = false;
  for (const c of game.creatures) {
    if (c.dead) continue;
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d > w.range + CREATURES[c.kind].radius) continue;
    const a = Math.atan2(c.y - p.y, c.x - p.x);
    let diff = Math.abs(a - p.angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.1) continue;
    const kx = Math.cos(a) * 14; const ky = Math.sin(a) * 14;
    damageCreature(game, c, w.damage + p.damageBonus, kx, ky);
    hitAny = true;
  }
  // A swing also shakes a nearby node loose (axe helps).
  if (!hitAny && p.inv.tool === 'axe') {
    for (const n of game.world.nodes) {
      if (n.kind !== 'tree') continue;
      if (Math.hypot(n.x - p.x, n.y - p.y) < 70) {
        n.hp -= 1;
        game.audio.chop();
        if (n.hp <= 0) {
          game.world.nodes.splice(game.world.nodes.indexOf(n), 1);
          addItem(p.inv, 'wood', 3);
          game.floats.push({ x: n.x, y: n.y - 20, text: '+3 Emberwood', life: 1, color: '#ffd98a' });
        }
        break;
      }
    }
  }
}

function feedNearestFire() {
  const p = game.player;
  const fire = nearestStructure(game.world, p.x, p.y, 90);
  if (fire && fire.type === 'campfire') feedFire(game, fire);
  else game.log('No campfire close enough to feed. Stand by one and press F.');
}

function useSelected() {
  const p = game.player;
  const slot = p.inv.slots[p.inv.selected];
  if (!slot) return;
  const id = slot.id;
  if (id === 'meal' || id === 'berry' || id === 'fish' || id === 'shell' || id === 'mushroom') eatItem(game, id);
  else if (id === 'poultice') {
    if (removeItem(p.inv, 'poultice', 1)) {
      p.health = Math.min(p.maxHealth, p.health + 35);
      game.audio.eat();
      game.log('Poultice pressed to the wound. +35 health.');
    }
  } else if (['torch', 'axe', 'spear', 'bow', 'lantern', 'bedroll'].includes(id)) {
    p.inv.tool = id;
    game.audio.pickup();
    game.log(`Equipped ${id}.`);
  }
}

function clickCraft(e) {
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
  for (const row of game.craftRows) {
    if (sx >= row.x && sx <= row.x + row.w && sy >= row.y && sy <= row.y + row.h) {
      craft(game, row.id);
      return;
    }
  }
}

function clickPerk(e) {
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
  for (const row of game.perkRows) {
    if (sx >= row.x && sx <= row.x + row.w && sy >= row.y && sy <= row.y + row.h) {
      applyPerk(row.id);
      game.screen = 'play';
      return;
    }
  }
}

function applyPerk(id) {
  const p = game.player;
  p.perks.add(id);
  if (id === 'sturdy') { p.maxHealth += 25; p.health = Math.min(p.maxHealth, p.health + 25); }
  if (id === 'forager') p.gatherSpeed = 2;
  if (id === 'emberborn') p.warmthMul = 0.5;
  if (id === 'sharpshooter') p.damageBonus += 6;
  if (id === 'bigbelly') { p.maxHunger += 30; p.hunger = p.maxHunger; }
  if (id === 'swift') p.speedMul = 1.15;
  if (id === 'trapper') { addItem(p.inv, 'snare', 2); }
  if (id === 'kindler') game.kindler = true;
  const perk = PERKS.find((k) => k.id === id);
  game.audio.dawn();
  game.log(`Boon chosen: ${perk.name} — ${perk.desc}`);
}

// ---- simulation ----

function onDusk() {
  game.audio.dusk();
  spawnNight(game);
  game.objective = `Night ${game.clock.day} — hold the fire until dawn`;
  game.log('Night falls. Something is out there.');
}

function onDawn() {
  game.nightsSurvived += 1;
  game.score += 100;
  game.audio.dawn();
  checkSnares(game);
  // The island regrows: a few fresh nodes sprout, hares return.
  regrowNodes();
  spawnHares(game, 3);
  // Burnt-out campfires go cold.
  for (const s of game.world.structures) {
    if (s.type === 'campfire' && s.fuel <= 0) s.lit = false;
  }
  if (game.nightsSurvived >= WORLD.nightsToWin && !game.endless) {
    game.screen = 'win';
    game.audio.win();
    game.log('Seven nights survived. The island is yours!');
    return;
  }
  // Dawn boon: three random perks, pick one.
  game.perkOptions = pickSome(Math.random, PERKS.filter((k) => !game.player.perks.has(k.id)), 3);
  if (game.perkOptions.length === 0) game.perkOptions = pickSome(Math.random, PERKS, 3);
  game.screen = 'perk';
  game.objective = `Day ${game.clock.day} — gather, build, prepare for night ${game.clock.day}`;
  game.log(`Dawn of day ${game.clock.day}. You survived the night! (+100)`);
}

function regrowNodes() {
  const kinds = Object.keys(NODES);
  const rng = Math.random;
  for (let i = 0; i < 14; i += 1) {
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const def = NODES[kind];
    const x = 120 + rng() * (WORLD.size - 240);
    const y = 120 + rng() * (WORLD.size - 240);
    if (!def.biomes.includes(biomeAt(game.world, x, y))) continue;
    if (game.world.nodes.some((n) => (n.x - x) ** 2 + (n.y - y) ** 2 < 130 * 130)) continue;
    game.world.nodes.push({ kind, x, y, hp: def.hp, maxHp: def.hp, phase: rng() * Math.PI * 2 });
  }
}

function updateObjective() {
  const p = game.player;
  if (game.screen !== 'play') return;
  if (game.clock.night) {
    game.objective = `Night ${game.clock.day} — hold the fire until dawn`;
  } else if (game.clock.day === 1 && countOf(p.inv, 'wood') < 3) {
    game.objective = 'Day 1 — gather wood and stone before dark (hold E near a tree)';
  } else if (game.structuresBuilt === 0) {
    game.objective = `Day ${game.clock.day} — press C and build a campfire before nightfall`;
  } else {
    game.objective = `Day ${game.clock.day} — gather, craft, and prepare for night ${game.clock.day}`;
  }
  game.biomeName = { meadow: 'Ashen Meadow', wood: 'Emberwood', shore: 'Cinder Shore' }[biomeAt(game.world, p.x, p.y)];
}

function step(dt) {
  game.time += dt;
  const p = game.player;

  // Clock.
  const transition = updateClock(game.clock, dt);
  if (transition === 'dusk') onDusk();
  if (transition === 'dawn') onDawn();
  updateWeather(game.world, dt, game.log);
  updateObjective();

  if (game.screen !== 'play') return;
  if (!p.alive) { game.screen = 'over'; game.audio.lose(); return; }

  // Player.
  const died = updatePlayer(p, game.input, game, dt);
  if (died.includes('died')) { game.screen = 'over'; game.audio.lose(); return; }

  // Creatures.
  const cDied = updateCreatures(game, dt);
  if (cDied === 'died') { game.screen = 'over'; game.audio.lose(); return; }

  // Projectiles.
  for (const pr of game.projectiles) {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    if (pr.hostile) {
      if (Math.hypot(pr.x - p.x, pr.y - p.y) < 18) {
        pr.life = 0;
        if (hurtPlayer(game, pr.damage, 'Ember Wisp')) { game.screen = 'over'; game.audio.lose(); return; }
      }
    } else {
      for (const c of game.creatures) {
        if (c.dead) continue;
        if (Math.hypot(pr.x - c.x, pr.y - c.y) < CREATURES[c.kind].radius + 4) {
          pr.life = 0;
          damageCreature(game, c, pr.damage, pr.vx * 0.03, pr.vy * 0.03);
          break;
        }
      }
    }
  }
  game.projectiles = game.projectiles.filter((pr) => pr.life > 0 && pr.x > 0 && pr.x < WORLD.size && pr.y > 0 && pr.y < WORLD.size);

  // Drops: walk over them to pick them up.
  for (const d of game.world.drops) {
    if (Math.hypot(d.x - p.x, d.y - p.y) < 30) {
      const left = addItem(p.inv, d.id, 1);
      if (left === 0) {
        game.world.drops.splice(game.world.drops.indexOf(d), 1);
        game.audio.pickup();
        game.floats.push({ x: d.x, y: d.y - 16, text: `+1 ${d.id}`, life: 0.8, color: '#ffd98a' });
      }
    }
  }

  // Campfire fuel burns down; a cold fire is just stones.
  for (const s of game.world.structures) {
    if (s.type === 'campfire' && s.lit) {
      s.fuel -= dt * (game.kindler ? 0.5 : 1);
      if (Math.random() < dt * 6) {
        game.particles.push({
          x: s.x + (Math.random() - 0.5) * 16, y: s.y - 8,
          vx: (Math.random() - 0.5) * 12, vy: -40 - Math.random() * 30,
          life: 0.7, max: 0.7, color: Math.random() < 0.5 ? '#ff7a2a' : '#ffd23c', size: 2.5,
        });
      }
      if (s.fuel <= 0) { s.lit = false; game.log('Your campfire has gone cold. Feed it wood (F).'); }
    }
  }

  // Particles and floating text.
  for (const pt of game.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
  for (const f of game.floats) f.life -= dt * 0.8;
  game.floats = game.floats.filter((f) => f.life > 0);
  for (const m of game.messages) m.life -= dt;
  game.messages = game.messages.filter((m) => m.life > 0);

  // Ambient music.
  game.audio.updateMusic(dt, game.clock.night);
}

// ---- frame ----

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.frozen && game.screen !== 'title') step(dt);
  if (game.frozen) game.time += dt;
  drawGame(ctx, game);
  if (game.screen === 'title') drawTitle(ctx, game);
  else {
    drawHUD(ctx, game);
    if (game.screen === 'craft') drawCraftPanel(ctx, game);
    if (game.screen === 'perk') drawPerkChoice(ctx, game);
    if (game.screen === 'over') drawEnd(ctx, game, false);
    if (game.screen === 'win') drawEnd(ctx, game, true);
  }
  requestAnimationFrame(frame);
}

// ---- screenshot mode (?shot=cover|day|night|craft) ----

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot, game);
  game.audio.muted = true;
}

// Debug handle (read-only state for testing; the game never calls it).
window.__emberfall = { get game() { return game; } };

// Status line for screen readers.
const status = document.getElementById('status');
if (status) status.textContent = 'EMBERFALL: survive 7 nights on Ashenmoor.';

requestAnimationFrame(frame);
