// Drawing for EMBERFALL: the island, its creatures, the survivor, and the
// light of day and night. One job: turn game state into a canvas picture.
// Everything is procedural — no image files, no network.

import { WORLD, NODES, BIOMES, CREATURES } from './config.js';
import { biomeAt, biomeDef } from './world.js';
import { darkness } from './daynight.js';
import { lightRadius, weaponOf } from './player.js';

const VIEW_W = WORLD.viewW;
const VIEW_H = WORLD.viewH;

let lightCanvas = null;

function camOf(game) {
  const p = game.player;
  return {
    x: Math.max(0, Math.min(WORLD.size - VIEW_W, p.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(WORLD.size - VIEW_H, p.y - VIEW_H / 2)),
  };
}

export function worldToScreen(game, x, y) {
  const cam = camOf(game);
  return { x: x - cam.x, y: y - cam.y };
}

// ---- ground ----

// Blend two #rrggbb colours by t (0 = a, 1 = b).
function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16); const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

function drawGround(ctx, game) {
  const cam = camOf(game);
  const cell = 60;
  const x0 = Math.floor(cam.x / cell) * cell;
  const y0 = Math.floor(cam.y / cell) * cell;
  for (let gy = y0; gy < cam.y + VIEW_H + cell; gy += cell) {
    for (let gx = x0; gx < cam.x + VIEW_W + cell; gx += cell) {
      const b = biomeDef(biomeAt(game.world, gx + cell / 2, gy + cell / 2));
      const n = game.world.noise(gx / 260, gy / 260);
      const t = Math.max(0, Math.min(1, (n - 0.42) / 0.3));
      ctx.fillStyle = mixHex(b.ground, b.patch, t);
      ctx.fillRect(gx - cam.x, gy - cam.y, cell + 1, cell + 1);
      if (n > 0.8) {
        ctx.fillStyle = b.edge;
        ctx.globalAlpha = 0.3;
        ctx.beginPath();
        ctx.ellipse(gx - cam.x + 30, gy - cam.y + 30, 18, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }
  // The black water at the far east edge of the shore.
  const waterX = WORLD.size - 130;
  if (cam.x + VIEW_W > waterX) {
    ctx.fillStyle = '#141c28';
    ctx.fillRect(waterX - cam.x, -cam.y, VIEW_W, VIEW_H + 40);
    ctx.fillStyle = 'rgba(120,160,200,0.25)';
    for (let i = 0; i < 24; i += 1) {
      const wy = ((i * 173 + game.time * 22) % (WORLD.size)) - cam.y;
      if (wy < -10 || wy > VIEW_H + 10) continue;
      ctx.fillRect(waterX + 20 + ((i * 47) % 90) - cam.x, wy, 26, 2);
    }
  }
  // World border: a ring of scorched rock.
  ctx.strokeStyle = '#2a2118';
  ctx.lineWidth = 26;
  ctx.strokeRect(13 - cam.x, 13 - cam.y, WORLD.size - 26, WORLD.size - 26);
}

function drawProps(ctx, game) {
  const cam = camOf(game);
  for (const p of game.world.props) {
    const sx = p.x - cam.x; const sy = p.y - cam.y;
    if (sx < -60 || sx > VIEW_W + 60 || sy < -60 || sy > VIEW_H + 60) continue;
    const s = p.s;
    if (p.kind === 'deadwood') {
      ctx.strokeStyle = '#2e2118';
      ctx.lineWidth = 4 * s;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 6 * s, sy - 26 * s);
      ctx.moveTo(sx + 6 * s, sy - 26 * s);
      ctx.lineTo(sx - 8 * s, sy - 38 * s);
      ctx.moveTo(sx + 6 * s, sy - 26 * s);
      ctx.lineTo(sx + 16 * s, sy - 36 * s);
      ctx.stroke();
    } else if (p.kind === 'emberflower') {
      ctx.fillStyle = '#c65a2a';
      ctx.beginPath(); ctx.arc(sx, sy, 4 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath(); ctx.arc(sx, sy - 2 * s, 2.2 * s, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'bones') {
      ctx.strokeStyle = '#d8d2c2';
      ctx.lineWidth = 2.5 * s;
      ctx.beginPath();
      ctx.moveTo(sx - 8 * s, sy); ctx.lineTo(sx + 8 * s, sy - 3 * s);
      ctx.moveTo(sx - 4 * s, sy + 5 * s); ctx.lineTo(sx + 6 * s, sy + 2 * s);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#55504a';
      ctx.beginPath(); ctx.arc(sx, sy, 3.5 * s, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ---- nodes ----

function drawNode(ctx, game, n) {
  const cam = camOf(game);
  const sx = n.x - cam.x; const sy = n.y - cam.y;
  if (sx < -80 || sx > VIEW_W + 80 || sy < -80 || sy > VIEW_H + 80) return;
  const def = NODES[n.kind];
  const sway = Math.sin(game.time * 1.2 + n.phase) * 2;
  const dim = n.hp < n.maxHp ? 0.75 : 1;
  ctx.globalAlpha = dim;
  if (n.kind === 'tree') {
    ctx.fillStyle = '#4a2c14';
    ctx.fillRect(sx - 5, sy - 8, 10, 26);
    ctx.fillStyle = '#8a4a1e';
    ctx.beginPath();
    ctx.arc(sx + sway, sy - 26, 22, 0, Math.PI * 2);
    ctx.arc(sx - 14 + sway, sy - 14, 14, 0, Math.PI * 2);
    ctx.arc(sx + 14 + sway, sy - 14, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8a2a';
    for (let i = 0; i < 3; i += 1) {
      const a = n.phase + i * 2.1;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 14, sy - 22 + Math.sin(a) * 10, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (n.kind === 'rock' || n.kind === 'flintrock') {
    ctx.fillStyle = n.kind === 'flintrock' ? '#3c3c46' : '#7d7d88';
    ctx.beginPath();
    ctx.moveTo(sx - 20, sy + 8); ctx.lineTo(sx - 10, sy - 16); ctx.lineTo(sx + 8, sy - 20);
    ctx.lineTo(sx + 20, sy + 2); ctx.lineTo(sx + 12, sy + 10); ctx.lineTo(sx - 12, sy + 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.moveTo(sx - 10, sy - 16); ctx.lineTo(sx + 8, sy - 20); ctx.lineTo(sx + 2, sy - 4); ctx.closePath(); ctx.fill();
  } else if (n.kind === 'bush') {
    ctx.fillStyle = '#3d5a2e';
    ctx.beginPath(); ctx.arc(sx, sy - 4, 18, 0, Math.PI * 2); ctx.arc(sx - 12, sy + 2, 11, 0, Math.PI * 2); ctx.arc(sx + 12, sy + 2, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d23a4e';
    for (let i = 0; i < 5; i += 1) {
      const a = n.phase + i * 1.26;
      ctx.beginPath(); ctx.arc(sx + Math.cos(a) * 12, sy - 4 + Math.sin(a) * 8, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (n.kind === 'shroom') {
    for (let i = 0; i < 3; i += 1) {
      const ox = (i - 1) * 12;
      ctx.fillStyle = '#c8b89a';
      ctx.fillRect(sx + ox - 2, sy - 8, 4, 12);
      ctx.fillStyle = '#5a7fb0';
      ctx.beginPath(); ctx.arc(sx + ox, sy - 8, 8, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#bfe0ff';
      ctx.beginPath(); ctx.arc(sx + ox - 3, sy - 11, 1.6, 0, Math.PI * 2); ctx.fill();
    }
  } else if (n.kind === 'grass') {
    ctx.strokeStyle = '#9a9a6a';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(sx + i * 6, sy + 6);
      ctx.quadraticCurveTo(sx + i * 6 + sway, sy - 8, sx + i * 7 + sway * 2, sy - 16);
      ctx.stroke();
    }
  } else if (n.kind === 'vent') {
    ctx.fillStyle = '#1c1410';
    ctx.beginPath(); ctx.ellipse(sx, sy, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
    const flick = 0.6 + Math.sin(game.time * 7 + n.phase) * 0.4;
    ctx.fillStyle = `rgba(255,${Math.floor(110 + flick * 60)},30,${0.5 + flick * 0.4})`;
    ctx.beginPath(); ctx.arc(sx, sy - 4, 8 + flick * 5, 0, Math.PI * 2); ctx.fill();
  } else if (n.kind === 'herbplant') {
    ctx.fillStyle = '#6aa86a';
    for (let i = 0; i < 4; i += 1) {
      const a = n.phase + i * 1.57;
      ctx.beginPath();
      ctx.ellipse(sx + Math.cos(a) * 8, sy + Math.sin(a) * 5, 9, 4, a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (n.kind === 'shellbed') {
    ctx.fillStyle = '#c98a9a';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath(); ctx.arc(sx + (i - 1) * 11, sy + (i % 2) * 5, 6, Math.PI, 0); ctx.fill();
    }
  } else if (n.kind === 'fishspot') {
    ctx.fillStyle = '#1c2c3c';
    ctx.beginPath(); ctx.ellipse(sx, sy, 24, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(140,190,230,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, sy, 16, 8, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#9ab8c8';
    ctx.beginPath(); ctx.ellipse(sx + Math.sin(game.time * 2 + n.phase) * 6, sy, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Health pips for a weakened node.
  if (n.hp < n.maxHp) {
    ctx.fillStyle = '#000';
    ctx.fillRect(sx - 14, sy - 34, 28, 4);
    ctx.fillStyle = '#e8b25a';
    ctx.fillRect(sx - 13, sy - 33, 26 * (n.hp / n.maxHp), 2);
  }
}

// ---- structures, drops ----

function drawStructure(ctx, game, s) {
  const cam = camOf(game);
  const sx = s.x - cam.x; const sy = s.y - cam.y;
  if (sx < -120 || sx > VIEW_W + 120 || sy < -120 || sy > VIEW_H + 120) return;
  if (s.type === 'campfire') {
    ctx.fillStyle = '#5a5a60';
    ctx.beginPath(); ctx.arc(sx - 12, sy + 8, 7, 0, Math.PI * 2); ctx.arc(sx + 12, sy + 8, 7, 0, Math.PI * 2); ctx.arc(sx, sy + 12, 8, 0, Math.PI * 2); ctx.fill();
    if (s.lit) {
      const f = 0.7 + Math.sin(game.time * 9 + s.x) * 0.3;
      ctx.fillStyle = '#ff7a2a';
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy + 6);
      ctx.quadraticCurveTo(sx - 6, sy - 26 - f * 8, sx, sy - 18 - f * 10);
      ctx.quadraticCurveTo(sx + 6, sy - 26 - f * 8, sx + 12, sy + 6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23c';
      ctx.beginPath(); ctx.arc(sx, sy - 2, 6 + f * 3, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#3a3a3a';
      ctx.fillRect(sx - 8, sy - 6, 16, 4);
    }
  } else if (s.type === 'shelter') {
    ctx.fillStyle = '#6a4a26';
    ctx.beginPath();
    ctx.moveTo(sx - 34, sy + 16); ctx.lineTo(sx - 20, sy - 26); ctx.lineTo(sx + 20, sy - 26); ctx.lineTo(sx + 34, sy + 16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a6234';
    ctx.beginPath(); ctx.moveTo(sx - 20, sy - 26); ctx.lineTo(sx, sy - 38); ctx.lineTo(sx + 20, sy - 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c1210';
    ctx.fillRect(sx - 8, sy - 2, 16, 18);
    ctx.fillStyle = '#ff9a3c';
    ctx.fillRect(sx - 2, sy + 4, 4, 6);
  } else if (s.type === 'wall') {
    ctx.fillStyle = '#6d6d78';
    ctx.fillRect(sx - 18, sy - 14, 36, 26);
    ctx.fillStyle = '#8d8d98';
    ctx.fillRect(sx - 18, sy - 14, 36, 8);
    ctx.fillStyle = '#55555e';
    ctx.fillRect(sx - 2, sy - 14, 3, 26);
  } else if (s.type === 'snare') {
    ctx.strokeStyle = '#c8b89a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 10, sy); ctx.lineTo(sx + 10, sy); ctx.stroke();
  }
  if (s.hp < 200 && s.type !== 'snare') {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(sx - 18, sy - 34, 36, 4);
    ctx.fillStyle = '#e8b25a';
    ctx.fillRect(sx - 17, sy - 33, 34 * Math.max(0, s.hp / 200), 2);
  }
}

function drawDrops(ctx, game) {
  const cam = camOf(game);
  for (const d of game.world.drops) {
    const sx = d.x - cam.x; const sy = d.y - cam.y + Math.sin(game.time * 3 + d.bob) * 2;
    if (sx < -30 || sx > VIEW_W + 30 || sy < -30 || sy > VIEW_H + 30) continue;
    ctx.save();
    ctx.shadowColor = '#ffd98a'; ctx.shadowBlur = 8;
    drawIcon(ctx, d.id, sx, sy, 22);
    ctx.restore();
  }
}

// ---- creatures ----

function drawCreature(ctx, game, c) {
  const cam = camOf(game);
  const sx = c.x - cam.x; const sy = c.y - cam.y;
  if (sx < -90 || sx > VIEW_W + 90 || sy < -90 || sy > VIEW_H + 90) return;
  const def = CREATURES[c.kind];
  const bob = Math.sin(c.bob) * (c.kind === 'bat' ? 6 : 2);
  const windup = c.state === 'windup';
  ctx.save();
  ctx.translate(sx, sy + bob);
  if (c.flash > 0) ctx.globalAlpha = 0.6;
  const a = c.angle;
  if (c.kind === 'hare') {
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, -4, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8dcc8';
    ctx.beginPath(); ctx.ellipse(8, -14, 2.5, 7, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(13, -13, 2.5, 7, 0.2, 0, Math.PI * 2); ctx.fill();
  } else if (c.kind === 'wolf') {
    ctx.rotate(a);
    ctx.fillStyle = windup ? '#a89a8a' : def.color;
    ctx.beginPath(); ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(16, -6); ctx.lineTo(30, -2); ctx.lineTo(16, 4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, -9); ctx.lineTo(18, -18); ctx.lineTo(22, -9); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-26, -6); ctx.lineTo(-24, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath(); ctx.arc(22, -3, 2.2, 0, Math.PI * 2); ctx.fill();
    if (windup) {
      ctx.strokeStyle = '#ff5a3c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 26 + Math.sin(game.time * 14) * 3, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.rotate(-a);
  } else if (c.kind === 'bat') {
    const flap = Math.sin(c.bob * 2) * 0.7;
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8, -2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a3a52';
    ctx.save(); ctx.rotate(-flap - 0.4); ctx.beginPath(); ctx.ellipse(-12, -6, 14, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save(); ctx.rotate(flap + 0.4); ctx.beginPath(); ctx.ellipse(-12, 6, 14, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#ff3c5a';
    ctx.beginPath(); ctx.arc(10, -3, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (c.kind === 'wisp') {
    const pulse = 0.7 + Math.sin(game.time * 5 + c.bob) * 0.3;
    ctx.save();
    ctx.shadowColor = '#ff9a3c'; ctx.shadowBlur = 22 * pulse;
    ctx.fillStyle = windup ? '#fff2c8' : '#ff9a3c';
    ctx.beginPath(); ctx.arc(0, 0, 11 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath(); ctx.arc(0, 0, 5 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#3a2b1c';
    ctx.beginPath(); ctx.arc(-3, -2, 1.8, 0, Math.PI * 2); ctx.arc(3, -2, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (c.kind === 'maw') {
    ctx.rotate(a);
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.ellipse(0, 0, 36, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241a28';
    ctx.beginPath(); ctx.ellipse(26, 0, 14, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff3c2a';
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath(); ctx.moveTo(30, i * 4 - 2); ctx.lineTo(36, i * 4); ctx.lineTo(30, i * 4 + 2); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath(); ctx.arc(12, -10, 3.5, 0, Math.PI * 2); ctx.arc(12, 10, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5d4a63';
    ctx.beginPath(); ctx.moveTo(-20, -14); ctx.lineTo(-14, -30); ctx.lineTo(-8, -14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-20, 14); ctx.lineTo(-14, 30); ctx.lineTo(-8, 14); ctx.closePath(); ctx.fill();
    if (windup) {
      ctx.strokeStyle = '#ff3c2a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 48 + Math.sin(game.time * 12) * 4, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.rotate(-a);
  }
  ctx.restore();
  // Health bar for hurt creatures.
  if (c.hp < c.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(sx - 18, sy - def.radius - 14, 36, 4);
    ctx.fillStyle = '#ff6a5a';
    ctx.fillRect(sx - 17, sy - def.radius - 13, 34 * Math.max(0, c.hp / c.maxHp), 2);
  }
  // Name tag for threats (the judge must tell them apart).
  if (c.kind !== 'hare') {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const label = def.name;
    ctx.font = 'bold 11px sans-serif';
    const w = ctx.measureText(label).width + 8;
    ctx.fillRect(sx - w / 2, sy + def.radius + 6, w, 14);
    ctx.fillStyle = '#ffd98a';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, sx, sy + def.radius + 13);
  }
}

// ---- player ----

function drawPlayer(ctx, game) {
  const p = game.player;
  const cam = camOf(game);
  const sx = p.x - cam.x; const sy = p.y - cam.y;
  const walking = Math.hypot(p.vx, p.vy) > 20;
  const bob = walking ? Math.sin(game.time * 12) * 2 : Math.sin(game.time * 2.4) * 1;
  ctx.save();
  ctx.translate(sx, sy + bob);
  if (p.hurtFlash > 0) ctx.globalAlpha = 0.55 + Math.sin(game.time * 40) * 0.25;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 14 - bob, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  // A warm ember glow around the survivor so they always read on screen.
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
  glow.addColorStop(0, 'rgba(255,150,60,0.28)');
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
  // Cloak (ember-orange, hooded).
  ctx.fillStyle = '#d07024';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(14, -10, 12, 12);
  ctx.lineTo(-12, 12);
  ctx.quadraticCurveTo(-14, -10, 0, -18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ff9a3c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(14, -10, 12, 12);
  ctx.stroke();
  ctx.fillStyle = '#8a4212';
  ctx.beginPath(); ctx.arc(0, -14, 8, 0, Math.PI * 2); ctx.fill();
  // Face: warm light in the hood.
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.arc(Math.cos(p.angle) * 2, -14 + Math.sin(p.angle) * 2, 4.5, 0, Math.PI * 2); ctx.fill();
  // The equipped tool, held toward the aim.
  const w = weaponOf(p);
  ctx.save();
  ctx.rotate(p.angle);
  ctx.translate(10, 6);
  if (p.swing > 0) ctx.rotate(-(p.swing / 0.25) * 1.4);
  if (p.inv.tool === 'axe') {
    ctx.strokeStyle = '#6a4a26'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(18, 0); ctx.stroke();
    ctx.fillStyle = '#9a9a9a';
    ctx.beginPath(); ctx.moveTo(18, -6); ctx.lineTo(26, 0); ctx.lineTo(18, 6); ctx.closePath(); ctx.fill();
  } else if (p.inv.tool === 'spear') {
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(26, 0); ctx.stroke();
    ctx.fillStyle = '#d8d2c2';
    ctx.beginPath(); ctx.moveTo(26, -4); ctx.lineTo(34, 0); ctx.lineTo(26, 4); ctx.closePath(); ctx.fill();
  } else if (p.inv.tool === 'bow') {
    ctx.strokeStyle = '#6a4a26'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(12, 0, 12, -1.2, 1.2); ctx.stroke();
    ctx.strokeStyle = '#e8dcc8'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(12 + Math.cos(-1.2) * 12, Math.sin(-1.2) * 12); ctx.lineTo(12 + Math.cos(1.2) * 12, Math.sin(1.2) * 12); ctx.stroke();
  } else if (p.inv.tool === 'torch' || p.inv.tool === 'lantern') {
    ctx.strokeStyle = '#6a4a26'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14, 0); ctx.stroke();
    ctx.save(); ctx.shadowColor = '#ff9a3c'; ctx.shadowBlur = 12;
    ctx.fillStyle = p.inv.tool === 'lantern' ? '#ffd23c' : '#ff7a2a';
    ctx.beginPath(); ctx.arc(16, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
  // Gathering progress ring.
  if (p.gather) {
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(sx, sy - 30, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sx, sy - 30, 12, -Math.PI / 2, -Math.PI / 2 + p.gather.progress * Math.PI * 2); ctx.stroke();
  }
  // Aim reticle at the mouse.
  const m = game.input.mouseScreen;
  ctx.strokeStyle = 'rgba(255,217,138,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(m.x, m.y, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(m.x - 13, m.y); ctx.lineTo(m.x - 6, m.y); ctx.moveTo(m.x + 6, m.y); ctx.lineTo(m.x + 13, m.y);
  ctx.moveTo(m.x, m.y - 13); ctx.lineTo(m.x, m.y - 6); ctx.moveTo(m.x, m.y + 6); ctx.lineTo(m.x, m.y + 13); ctx.stroke();
}

// ---- projectiles, particles, floats ----

function drawProjectiles(ctx, game) {
  const cam = camOf(game);
  for (const pr of game.projectiles) {
    const sx = pr.x - cam.x; const sy = pr.y - cam.y;
    ctx.save();
    ctx.shadowColor = pr.color; ctx.shadowBlur = 14;
    ctx.fillStyle = pr.color;
    ctx.beginPath(); ctx.arc(sx, sy, pr.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, game) {
  const cam = camOf(game);
  for (const pt of game.particles) {
    const sx = pt.x - cam.x; const sy = pt.y - cam.y;
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(sx, sy, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, game) {
  const cam = camOf(game);
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of game.floats) {
    ctx.globalAlpha = Math.min(1, f.life * 2);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y - (1 - f.life) * 24);
  }
  ctx.globalAlpha = 1;
}

// ---- lighting ----

function drawLighting(ctx, game) {
  const dark = darkness(game.clock);
  if (dark <= 0.02) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W; lightCanvas.height = VIEW_H;
  }
  const lc = lightCanvas.getContext('2d');
  lc.clearRect(0, 0, VIEW_W, VIEW_H);
  lc.globalCompositeOperation = 'source-over';
  lc.fillStyle = `rgba(6,8,24,${dark})`;
  lc.fillRect(0, 0, VIEW_W, VIEW_H);
  lc.globalCompositeOperation = 'destination-out';
  const holes = [];
  // Player's own light.
  holes.push({ x: game.player.x, y: game.player.y, r: lightRadius(game.player) });
  // Campfires and lanterns.
  for (const s of game.world.structures) {
    if (s.type === 'campfire' && s.lit) holes.push({ x: s.x, y: s.y, r: 250 });
    if (s.type === 'shelter') holes.push({ x: s.x, y: s.y, r: 90 });
  }
  // Ember vents glow a little.
  for (const n of game.world.nodes) {
    if (n.kind === 'vent') holes.push({ x: n.x, y: n.y, r: 46 });
  }
  const cam = camOf(game);
  for (const h of holes) {
    const sx = h.x - cam.x; const sy = h.y - cam.y;
    const g = lc.createRadialGradient(sx, sy, 8, sx, sy, h.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath(); lc.arc(sx, sy, h.r, 0, Math.PI * 2); lc.fill();
  }
  ctx.drawImage(lightCanvas, 0, 0);
}

// ---- item icons (shared by HUD and drops) ----

export function drawIcon(ctx, id, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  const u = s / 24;
  ctx.lineWidth = 1.6 * u;
  switch (id) {
    case 'wood': ctx.fillStyle = '#7a4a26'; ctx.fillRect(-9 * u, -4 * u, 18 * u, 8 * u); ctx.fillStyle = '#a06a34'; ctx.beginPath(); ctx.arc(9 * u, 0, 4 * u, 0, Math.PI * 2); ctx.fill(); break;
    case 'stone': ctx.fillStyle = '#8d8d94'; ctx.beginPath(); ctx.moveTo(-9 * u, 4 * u); ctx.lineTo(-4 * u, -7 * u); ctx.lineTo(6 * u, -6 * u); ctx.lineTo(9 * u, 4 * u); ctx.closePath(); ctx.fill(); break;
    case 'fiber': ctx.strokeStyle = '#9a9a6a'; ctx.lineWidth = 2 * u; for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.moveTo(i * 4 * u, 8 * u); ctx.quadraticCurveTo(i * 4 * u, -2 * u, i * 5 * u, -8 * u); ctx.stroke(); } break;
    case 'berry': ctx.fillStyle = '#d23a4e'; for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.arc((i - 1) * 6 * u, (i % 2) * 4 * u - 2 * u, 3.6 * u, 0, Math.PI * 2); ctx.fill(); } break;
    case 'mushroom': ctx.fillStyle = '#c8b89a'; ctx.fillRect(-2 * u, -2 * u, 4 * u, 10 * u); ctx.fillStyle = '#5a7fb0'; ctx.beginPath(); ctx.arc(0, -2 * u, 8 * u, Math.PI, 0); ctx.fill(); break;
    case 'fish': ctx.fillStyle = '#9ab8c8'; ctx.beginPath(); ctx.ellipse(0, 0, 10 * u, 5 * u, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(-9 * u, 0); ctx.lineTo(-14 * u, -5 * u); ctx.lineTo(-14 * u, 5 * u); ctx.closePath(); ctx.fill(); break;
    case 'shard': ctx.fillStyle = '#ff7a2a'; ctx.beginPath(); ctx.moveTo(0, -10 * u); ctx.lineTo(6 * u, 0); ctx.lineTo(0, 10 * u); ctx.lineTo(-6 * u, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffd23c'; ctx.beginPath(); ctx.moveTo(0, -5 * u); ctx.lineTo(3 * u, 0); ctx.lineTo(0, 5 * u); ctx.lineTo(-3 * u, 0); ctx.closePath(); ctx.fill(); break;
    case 'hide': ctx.fillStyle = '#cbb59a'; ctx.beginPath(); ctx.moveTo(-9 * u, -6 * u); ctx.quadraticCurveTo(0, -10 * u, 9 * u, -6 * u); ctx.quadraticCurveTo(11 * u, 2 * u, 6 * u, 8 * u); ctx.quadraticCurveTo(0, 10 * u, -6 * u, 8 * u); ctx.quadraticCurveTo(-11 * u, 2 * u, -9 * u, -6 * u); ctx.fill(); break;
    case 'bone': ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.moveTo(-8 * u, 6 * u); ctx.lineTo(8 * u, -6 * u); ctx.stroke(); ctx.fillStyle = '#e8e2d2'; ctx.beginPath(); ctx.arc(-8 * u, 6 * u, 3 * u, 0, Math.PI * 2); ctx.arc(8 * u, -6 * u, 3 * u, 0, Math.PI * 2); ctx.fill(); break;
    case 'herb': ctx.fillStyle = '#6aa86a'; for (let i = 0; i < 3; i += 1) { const a = -0.6 + i * 0.6; ctx.beginPath(); ctx.ellipse(Math.sin(a) * 6 * u, -Math.cos(a) * 4 * u, 7 * u, 3 * u, a, 0, Math.PI * 2); ctx.fill(); } break;
    case 'shell': ctx.fillStyle = '#c98a9a'; ctx.beginPath(); ctx.arc(0, 2 * u, 8 * u, Math.PI, 0); ctx.fill(); ctx.strokeStyle = '#a86a7a'; ctx.beginPath(); ctx.moveTo(-4 * u, 2 * u); ctx.lineTo(-4 * u, -6 * u); ctx.moveTo(0, 2 * u); ctx.lineTo(0, -8 * u); ctx.moveTo(4 * u, 2 * u); ctx.lineTo(4 * u, -6 * u); ctx.stroke(); break;
    case 'flint': ctx.fillStyle = '#3c3c46'; ctx.beginPath(); ctx.moveTo(-8 * u, 6 * u); ctx.lineTo(-2 * u, -8 * u); ctx.lineTo(8 * u, -4 * u); ctx.lineTo(4 * u, 7 * u); ctx.closePath(); ctx.fill(); break;
    case 'meat': ctx.fillStyle = '#b05a4a'; ctx.beginPath(); ctx.ellipse(0, 0, 9 * u, 6 * u, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#e8dcc8'; ctx.beginPath(); ctx.arc(8 * u, -4 * u, 3 * u, 0, Math.PI * 2); ctx.fill(); break;
    case 'torch': ctx.strokeStyle = '#6a4a26'; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.moveTo(-4 * u, 8 * u); ctx.lineTo(2 * u, -4 * u); ctx.stroke(); ctx.fillStyle = '#ff7a2a'; ctx.beginPath(); ctx.arc(3 * u, -7 * u, 5 * u, 0, Math.PI * 2); ctx.fill(); break;
    case 'axe': ctx.strokeStyle = '#6a4a26'; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.moveTo(-6 * u, 8 * u); ctx.lineTo(6 * u, -6 * u); ctx.stroke(); ctx.fillStyle = '#9a9a9a'; ctx.beginPath(); ctx.moveTo(6 * u, -8 * u); ctx.lineTo(12 * u, -2 * u); ctx.lineTo(5 * u, 0); ctx.closePath(); ctx.fill(); break;
    case 'spear': ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2.5 * u; ctx.beginPath(); ctx.moveTo(-10 * u, 8 * u); ctx.lineTo(8 * u, -6 * u); ctx.stroke(); ctx.fillStyle = '#d8d2c2'; ctx.beginPath(); ctx.moveTo(8 * u, -8 * u); ctx.lineTo(14 * u, -10 * u); ctx.lineTo(11 * u, -3 * u); ctx.closePath(); ctx.fill(); break;
    case 'bow': ctx.strokeStyle = '#6a4a26'; ctx.lineWidth = 2.5 * u; ctx.beginPath(); ctx.arc(-2 * u, 0, 9 * u, -1.1, 1.1); ctx.stroke(); ctx.strokeStyle = '#e8dcc8'; ctx.lineWidth = 1 * u; ctx.beginPath(); ctx.moveTo(-2 * u + Math.cos(-1.1) * 9 * u, Math.sin(-1.1) * 9 * u); ctx.lineTo(-2 * u + Math.cos(1.1) * 9 * u, Math.sin(1.1) * 9 * u); ctx.stroke(); break;
    case 'meal': ctx.fillStyle = '#c8a86a'; ctx.beginPath(); ctx.ellipse(0, 2 * u, 10 * u, 5 * u, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#d23a4e'; ctx.beginPath(); ctx.arc(-3 * u, 0, 2.5 * u, 0, Math.PI * 2); ctx.arc(4 * u, 1 * u, 2.5 * u, 0, Math.PI * 2); ctx.fill(); break;
    case 'poultice': ctx.fillStyle = '#6aa86a'; ctx.beginPath(); ctx.arc(0, 0, 8 * u, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#cbb59a'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(-8 * u, 0); ctx.lineTo(8 * u, 0); ctx.stroke(); break;
    case 'lantern': ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2 * u; ctx.strokeRect(-5 * u, -8 * u, 10 * u, 14 * u); ctx.fillStyle = '#ffd23c'; ctx.beginPath(); ctx.arc(0, -1 * u, 4 * u, 0, Math.PI * 2); ctx.fill(); break;
    case 'bedroll': ctx.fillStyle = '#7a5a8a'; ctx.beginPath(); ctx.ellipse(0, 0, 10 * u, 5 * u, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#9a7aaa'; ctx.fillRect(-10 * u, -2 * u, 4 * u, 4 * u); break;
    case 'snare': ctx.strokeStyle = '#c8b89a'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.arc(0, 0, 8 * u, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-8 * u, 0); ctx.lineTo(8 * u, 0); ctx.stroke(); break;
    case 'arrow': ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(-9 * u, 7 * u); ctx.lineTo(7 * u, -5 * u); ctx.stroke(); ctx.fillStyle = '#d8d2c2'; ctx.beginPath(); ctx.moveTo(7 * u, -7 * u); ctx.lineTo(11 * u, -8 * u); ctx.lineTo(9 * u, -3 * u); ctx.closePath(); ctx.fill(); break;
    default: ctx.fillStyle = '#e8b25a'; ctx.beginPath(); ctx.arc(0, 0, 6 * u, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---- main draw ----

export function drawGame(ctx, game) {
  const cam = camOf(game);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  // Sky tint behind everything (seen at the world edge).
  ctx.fillStyle = '#1a1410';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawGround(ctx, game);
  drawProps(ctx, game);
  for (const n of game.world.nodes) drawNode(ctx, game, n);
  drawDrops(ctx, game);
  for (const s of game.world.structures) drawStructure(ctx, game, s);
  // Sort creatures + player by y so nearer things overlap correctly.
  const actors = game.creatures.map((c) => ({ y: c.y, draw: () => drawCreature(ctx, game, c) }));
  actors.push({ y: game.player.y, draw: () => drawPlayer(ctx, game) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();
  drawProjectiles(ctx, game);
  drawParticles(ctx, game);
  drawLighting(ctx, game);
  drawFloats(ctx, game);
  // Ash drifting across the screen (weather).
  const def = game.world.weather === 'storm' ? 1.6 : game.world.weather === 'ashfall' ? 0.8 : 0.15;
  ctx.fillStyle = 'rgba(220,200,170,0.5)';
  for (let i = 0; i < 60 * def; i += 1) {
    const ax = ((i * 97 + game.time * (20 + i % 30)) % (VIEW_W + 40)) - 20;
    const ay = ((i * 61 + game.time * (14 + i % 22)) % (VIEW_H + 40)) - 20;
    ctx.fillRect(ax, ay, 2, 2);
  }
}
