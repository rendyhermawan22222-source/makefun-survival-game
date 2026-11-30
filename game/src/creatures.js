// The creatures of Ashenmoor: hares to hunt, and three named threats — plus
// the Night Maw that comes for you on the seventh night. One job: spawn them,
// steer them, and telegraph their attacks so the player can answer.

import { CREATURES } from './config.js';
import { darkness } from './daynight.js';
import { hurtPlayer } from './player.js';

// How many of each threat the night calls, by night number.
export function nightSpawnPlan(night, storm) {
  const plan = [];
  const wolves = Math.min(2 + Math.floor(night / 2), 6);
  const bats = night >= 2 ? Math.min(1 + Math.floor(night / 2), 5) : 0;
  const wisps = night >= 3 ? Math.min(1 + Math.floor((night - 2) / 2), 4) : 0;
  for (let i = 0; i < wolves; i += 1) plan.push('wolf');
  for (let i = 0; i < bats; i += 1) plan.push('bat');
  for (let i = 0; i < wisps; i += 1) plan.push('wisp');
  if (storm) plan.push('bat', 'wisp');
  if (night >= 7) plan.push('maw');
  return plan;
}

export function spawnCreature(game, kind, x, y) {
  const def = CREATURES[kind];
  const c = {
    kind, x, y,
    hp: def.hp, maxHp: def.hp,
    vx: 0, vy: 0,
    angle: 0,
    state: 'wander',   // wander | chase | windup | strike | flee
    stateT: 0,
    wanderA: Math.random() * Math.PI * 2,
    bob: Math.random() * Math.PI * 2,
    flash: 0,
    dead: false,
  };
  game.creatures.push(c);
  return c;
}

// Spawn the night's threats at the world's edge, away from the player's fire.
export function spawnNight(game) {
  const plan = nightSpawnPlan(game.clock.day, game.world.weather === 'storm');
  const p = game.player;
  for (const kind of plan) {
    const a = Math.random() * Math.PI * 2;
    const r = 700 + Math.random() * 350;
    let x = p.x + Math.cos(a) * r;
    let y = p.y + Math.sin(a) * r;
    x = Math.max(60, Math.min(3540, x));
    y = Math.max(60, Math.min(3540, y));
    spawnCreature(game, kind, x, y);
  }
  if (plan.length > 0) {
    game.log(`Night ${game.clock.day}: ${plan.length} shapes move in the dark…`);
    game.audio.howl();
  }
}

// Hares wander in by day; a few always graze near the meadow.
export function spawnHares(game, n) {
  const p = game.player;
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const r = 200 + Math.random() * 500;
    spawnCreature(game, 'hare', Math.max(60, Math.min(3540, p.x + Math.cos(a) * r)), Math.max(60, Math.min(3540, p.y + Math.sin(a) * r)));
  }
}

// One step for every creature. Returns 'died' when the player is killed.
export function updateCreatures(game, dt) {
  const p = game.player;
  const dark = darkness(game.clock);
  for (const c of game.creatures) {
    if (c.dead) continue;
    const def = CREATURES[c.kind];
    c.flash = Math.max(0, c.flash - dt);
    c.bob += dt * 6;
    const dx = p.x - c.x; const dy = p.y - c.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist; const ny = dy / dist;
    c.stateT -= dt;

    // A lantern's light holds wisps at bay; firelight slows wolves a little.
    const lantern = p.inv.tool === 'lantern';
    const wispHeld = c.kind === 'wisp' && lantern && dist < 260;

    if (c.kind === 'hare') {
      // Prey: graze, then bolt when the player gets close.
      if (dist < 130) { c.state = 'flee'; c.stateT = 0.8; }
      if (c.state === 'flee') {
        c.x -= nx * def.speed * dt; c.y -= ny * def.speed * dt;
        if (c.stateT <= 0) c.state = 'wander';
      } else {
        if (c.stateT <= 0) { c.wanderA = Math.random() * Math.PI * 2; c.stateT = 1 + Math.random() * 2; }
        c.x += Math.cos(c.wanderA) * def.speed * 0.35 * dt;
        c.y += Math.sin(c.wanderA) * def.speed * 0.35 * dt;
      }
      c.angle = Math.atan2(c.vy, c.vx);
      continue;
    }

    const seesPlayer = dist < 520 + dark * 260;
    const inStrike = dist < def.radius + 26;

    if (c.state === 'windup') {
      // Telegraph: rear back, glow, then strike. The player can dodge or hit first.
      if (c.stateT <= 0) {
        c.state = 'strike'; c.stateT = 0.22;
        if (c.kind === 'wisp') {
          game.projectiles.push({ x: c.x, y: c.y, vx: nx * 320, vy: ny * 320, life: 1.6, damage: def.damage, hostile: true, color: '#ff9a3c', size: 7 });
          game.audio.spit();
        } else if (inStrike || dist < def.radius + 60) {
          if (hurtPlayer(game, def.damage, def.name)) return 'died';
          game.audio.bite();
        }
      }
    } else if (c.state === 'strike') {
      c.x += nx * 260 * dt; c.y += ny * 260 * dt;
      if (c.stateT <= 0) { c.state = 'chase'; c.stateT = 0.4; }
    } else if (seesPlayer && !wispHeld) {
      c.state = 'chase';
      const speed = def.speed * (game.world.weather === 'storm' && c.kind === 'bat' ? 1.15 : 1);
      // Wisps keep their distance and spit; wolves and bats close in.
      if (c.kind === 'wisp' && dist < 220) {
        c.x -= nx * speed * 0.6 * dt; c.y -= ny * speed * 0.6 * dt;
      } else {
        c.x += nx * speed * dt; c.y += ny * speed * dt;
      }
      if (inStrike && c.stateT <= 0) {
        c.state = 'windup'; c.stateT = def.tell;
        game.audio.growl();
      }
      if (c.kind === 'wisp' && dist < 380 && c.stateT <= 0) {
        c.state = 'windup'; c.stateT = def.tell;
      }
    } else {
      // Wander the dark until something draws them.
      if (c.stateT <= 0) { c.wanderA = Math.random() * Math.PI * 2; c.stateT = 1 + Math.random() * 2; }
      c.x += Math.cos(c.wanderA) * def.speed * 0.3 * dt;
      c.y += Math.sin(c.wanderA) * def.speed * 0.3 * dt;
      c.state = 'wander';
    }
    c.angle = Math.atan2(dy, dx);
    // Walls block them: they chew instead of passing through.
    for (const s of game.world.structures) {
      if (s.type !== 'wall') continue;
      const d = Math.hypot(c.x - s.x, c.y - s.y);
      if (d < 20 + def.radius) {
        const push = (20 + def.radius - d);
        c.x += (c.x - s.x) / (d || 1) * push;
        c.y += (c.y - s.y) / (d || 1) * push;
        if (c.state === 'chase' && Math.random() < dt * 0.5) {
          s.hp -= def.damage;
          game.particles.push({ x: s.x, y: s.y - 10, vx: 0, vy: -30, life: 0.4, max: 0.4, color: '#9a9a9a', size: 3 });
          if (s.hp <= 0) {
            game.world.structures.splice(game.world.structures.indexOf(s), 1);
            game.log('A wall crumbles under the assault!');
          }
        }
      }
    }
    c.x = Math.max(40, Math.min(3560, c.x));
    c.y = Math.max(40, Math.min(3560, c.y));
  }
  // Sweep the dead.
  game.creatures = game.creatures.filter((c) => !c.dead);
  return null;
}

// Damage a creature; drops loot and score on death. Returns true when killed.
export function damageCreature(game, c, damage, kx, ky) {
  const def = CREATURES[c.kind];
  c.hp -= damage;
  c.flash = 0.18;
  c.x += kx; c.y += ky;
  game.audio.hit();
  game.floats.push({ x: c.x, y: c.y - def.radius - 6, text: `-${damage}`, life: 0.8, color: '#ffe08a' });
  if (c.hp > 0) return false;
  c.dead = true;
  game.score += def.xp;
  game.kills += 1;
  for (const loot of def.loot) {
    game.world.drops.push({ id: loot, x: c.x + (Math.random() - 0.5) * 30, y: c.y + (Math.random() - 0.5) * 30, bob: Math.random() * 6 });
  }
  game.particles.push({ x: c.x, y: c.y, vx: 0, vy: -40, life: 0.7, max: 0.7, color: def.color, size: 8 });
  game.floats.push({ x: c.x, y: c.y - 30, text: `${def.name} slain! +${def.xp}`, life: 1.4, color: '#ffd98a' });
  game.log(`${def.name} slain. It dropped ${def.loot.join(', ')}.`);
  return true;
}
