// The HUD and the screens: health/hunger/warmth bars, the day clock, the
// hotbar, the crafting panel, dawn perks, title and game-over. One job: every
// pixel that is interface, in the same ember art as the world.

import { WORLD, ITEMS, RECIPES, PERKS } from './config.js';
import { clockLabel, phaseSecondsLeft } from './daynight.js';
import { costText } from './crafting.js';
import { hasCost } from './inventory.js';
import { drawIcon } from './render.js';
import { weaponOf } from './player.js';

const W = WORLD.viewW;
const H = WORLD.viewH;

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(16,12,10,${alpha ?? 0.82})`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2);
  if (text) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 6, y + h / 2);
  }
}

export function drawHUD(ctx, game) {
  const p = game.player;
  // Top-left: the three survival bars.
  panel(ctx, 12, 12, 250, 92, 0.78);
  bar(ctx, 22, 22, 230, 18, p.health / p.maxHealth, '#c23a2a', 'HEALTH', `${Math.ceil(p.health)}`);
  bar(ctx, 22, 46, 230, 18, p.hunger / p.maxHunger, '#d88a2a', 'HUNGER', `${Math.ceil(p.hunger)}`);
  bar(ctx, 22, 70, 230, 18, p.warmth / p.maxWarmth, '#3a8ac2', 'WARMTH', `${Math.ceil(p.warmth)}`);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  const tool = p.inv.tool ? ITEMS[p.inv.tool].name : 'Bare hands';
  ctx.fillText(`Tool: ${tool}  •  Score ${game.score}`, 22, 118);

  // Top-centre: the day/night clock with a sun-moon dial.
  const label = clockLabel(game.clock);
  ctx.font = 'bold 15px sans-serif';
  const lw = ctx.measureText(label).width + 76;
  panel(ctx, W / 2 - lw / 2, 12, lw, 34, 0.78);
  const cx = W / 2 - lw / 2 + 22;
  const cy = 29;
  const cycle = game.clock.night ? 1 : 0;
  ctx.fillStyle = game.clock.night ? '#e8e0c8' : '#ffd23c';
  ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
  if (game.clock.night) {
    ctx.fillStyle = 'rgba(16,12,10,0.9)';
    ctx.beginPath(); ctx.arc(cx + 4, cy - 2, 8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, cx + 18, cy);
  // Objective line under the clock.
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.textAlign = 'center';
  ctx.fillText(game.objective, W / 2, 62);

  // Top-right: nights survived and the weather.
  panel(ctx, W - 232, 12, 220, 56, 0.78);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`NIGHTS SURVIVED: ${game.nightsSurvived} / ${WORLD.nightsToWin}`, W - 24, 30);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#c8b8a0';
  const weatherName = game.world.weather === 'storm' ? 'Ember Storm' : game.world.weather === 'ashfall' ? 'Ashfall' : 'Clear skies';
  ctx.fillText(`${weatherName}  •  ${game.biomeName}`, W - 24, 52);

  // Bottom: the hotbar.
  const slot = 52; const gap = 6;
  const bw = SLOTS_W(slot, gap);
  const bx = W / 2 - bw / 2;
  const by = H - slot - 12;
  panel(ctx, bx - 8, by - 8, bw + 16, slot + 16, 0.78);
  for (let i = 0; i < p.inv.slots.length; i += 1) {
    const x = bx + i * (slot + gap);
    const sel = i === p.inv.selected;
    ctx.fillStyle = sel ? 'rgba(255,178,90,0.35)' : 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, by, slot, slot);
    ctx.strokeStyle = sel ? '#ffd98a' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = sel ? 2 : 1;
    ctx.strokeRect(x + 0.5, by + 0.5, slot - 1, slot - 1);
    const s = p.inv.slots[i];
    if (s) {
      drawIcon(ctx, s.id, x + slot / 2, by + slot / 2 - 4, 30);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`x${s.count}`, x + slot - 5, by + slot - 7);
    }
    ctx.fillStyle = '#c8b8a0';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(i + 1), x + 4, by + 12);
  }
  // Equipped tool badge.
  const w = weaponOf(p);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${w.name} — ${w.damage} dmg`, W / 2, by - 16);

  // Message log, bottom-left above the hotbar.
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  let my = H - 96;
  for (let i = game.messages.length - 1; i >= 0 && my > H - 220; i -= 1) {
    const m = game.messages[i];
    ctx.globalAlpha = Math.min(1, m.life);
    ctx.fillStyle = '#ffe8c0';
    ctx.fillText(m.text, 22, my);
    my -= 19;
  }
  ctx.globalAlpha = 1;

  // Controls hint, bottom-right.
  ctx.fillStyle = 'rgba(200,184,160,0.85)';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move  •  Mouse aim  •  Click attack  •  E gather', W - 18, H - 96);
  ctx.fillText('C craft  •  Q eat  •  F feed fire  •  1-8 pack  •  M mute', W - 18, H - 78);

  // Low-stat warnings.
  if (p.health < 30) {
    ctx.fillStyle = 'rgba(194,58,42,0.9)';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YOU ARE BLEEDING — eat or heal!', W / 2, 96);
  } else if (p.hunger < 20) {
    ctx.fillStyle = 'rgba(216,138,42,0.9)';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STARVING — press Q to eat!', W / 2, 96);
  } else if (p.warmth < 20 && game.clock.night) {
    ctx.fillStyle = 'rgba(58,138,194,0.9)';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FREEZING — get to a campfire!', W / 2, 96);
  }
}

function SLOTS_W(slot, gap) {
  return 8 * slot + 7 * gap;
}

// ---- crafting panel ----

export function drawCraftPanel(ctx, game) {
  const p = game.player;
  const pw = 560; const ph = 470;
  const px = W / 2 - pw / 2; const py = H / 2 - ph / 2;
  panel(ctx, px, py, pw, ph, 0.94);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('CRAFT — what the island gives, your hands make', px + 18, py + 26);
  ctx.fillStyle = '#c8b8a0';
  ctx.font = '12px sans-serif';
  ctx.fillText('Click a recipe to make it. Structures rise in front of you.  [C or Esc to close]', px + 18, py + 48);
  let y = py + 66;
  const rowH = 28;
  game.craftRows = [];
  for (const r of RECIPES) {
    const ok = hasCost(p.inv, r.cost);
    const row = { x: px + 12, y, w: pw - 24, h: rowH, id: r.id };
    game.craftRows.push(row);
    ctx.fillStyle = ok ? 'rgba(255,178,90,0.16)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(row.x, row.y, row.w, row.h);
    ctx.strokeStyle = ok ? '#8a6a3a' : 'rgba(255,255,255,0.15)';
    ctx.strokeRect(row.x + 0.5, row.y + 0.5, row.w - 1, row.h - 1);
    drawIcon(ctx, r.id, row.x + 22, row.y + row.h / 2, 22);
    ctx.fillStyle = ok ? '#fff' : '#8a8078';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(r.name, row.x + 42, row.y + row.h / 2);
    const cost = costText(r.cost);
    ctx.font = '12px sans-serif';
    const costW = ctx.measureText(cost).width;
    ctx.fillStyle = ok ? '#a8e6a1' : '#c88a7a';
    ctx.textAlign = 'right';
    ctx.fillText(cost, row.x + row.w - 10, row.y + row.h / 2);
    // Tip, clipped so it never runs into the cost.
    ctx.fillStyle = '#c8b8a0';
    ctx.textAlign = 'left';
    const tipMax = row.x + row.w - 10 - costW - 14 - (row.x + 170);
    let tip = r.tip;
    while (tip.length > 4 && ctx.measureText(tip).width > tipMax) tip = tip.slice(0, -4) + '…';
    ctx.fillText(tip, row.x + 170, row.y + row.h / 2);
    y += rowH + 2;
  }
}

// ---- dawn perk choice ----

export function drawPerkChoice(ctx, game) {
  const pw = 640; const ph = 240;
  const px = W / 2 - pw / 2; const py = H / 2 - ph / 2;
  panel(ctx, px, py, pw, ph, 0.95);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`DAWN OF DAY ${game.clock.day} — you survived the night`, W / 2, py + 34);
  ctx.fillStyle = '#fff';
  ctx.font = '14px sans-serif';
  ctx.fillText('The island grants a boon. Choose one:', W / 2, py + 62);
  const bw = 190; const bh = 110; const gap = 14;
  const x0 = W / 2 - (3 * bw + 2 * gap) / 2;
  game.perkRows = [];
  for (let i = 0; i < 3; i += 1) {
    const perk = game.perkOptions[i];
    const x = x0 + i * (bw + gap);
    const y = py + 88;
    game.perkRows.push({ x, y, w: bw, h: bh, id: perk.id });
    ctx.fillStyle = 'rgba(255,178,90,0.14)';
    ctx.fillRect(x, y, bw, bh);
    ctx.strokeStyle = '#8a6a3a';
    ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(perk.name, x + bw / 2, y + 26);
    ctx.fillStyle = '#e8dcc8';
    ctx.font = '12px sans-serif';
    wrapText(ctx, perk.desc, x + bw / 2, y + 52, bw - 20, 16);
  }
}

function wrapText(ctx, text, cx, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, yy);
      line = word;
      yy += lh;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

// ---- title / game over / victory ----

export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(10,6,4,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff9a3c';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('EMBERFALL', W / 2, H / 2 - 150);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Survive 7 nights on Ashenmoor — 12 craftables, 5 creatures, 3 biomes', W / 2, H / 2 - 100);
  ctx.fillStyle = '#e8dcc8';
  ctx.font = '15px sans-serif';
  const lines = [
    'Gather by day. The Ash Wolves, Cinder Bats and Ember Wisps hunt by night.',
    'Craft tools, a campfire, walls and a shelter. Cook, heal, and choose a boon at dawn.',
    'On the seventh night the Night Maw comes for you. Survive it — then the island is yours.',
    '',
    'WASD move  •  Mouse aim  •  Click to attack  •  Hold E to gather',
    'C craft  •  Q eat  •  F feed the fire  •  1-8 use pack  •  M mute',
  ];
  let y = H / 2 - 52;
  for (const line of lines) { ctx.fillText(line, W / 2, y); y += 26; }
  const pulse = 0.7 + Math.sin(game.time * 3) * 0.3;
  ctx.fillStyle = `rgba(255,217,138,${pulse})`;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('CLICK TO BEGIN', W / 2, H / 2 + 130);
  ctx.fillStyle = '#8a8078';
  ctx.font = '12px sans-serif';
  ctx.fillText('An original game — art, sounds and music made for this island. No network, no files but these.', W / 2, H / 2 + 168);
}

export function drawEnd(ctx, game, won) {
  ctx.fillStyle = 'rgba(10,6,4,0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = won ? '#ffd23c' : '#ff6a5a';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(won ? 'THE ISLAND IS YOURS' : 'THE EMBERS TAKE YOU', W / 2, H / 2 - 120);
  ctx.fillStyle = '#e8dcc8';
  ctx.font = '18px sans-serif';
  const lines = [
    `Nights survived: ${game.nightsSurvived} of ${WORLD.nightsToWin}`,
    `Creatures slain: ${game.kills}   •   Structures built: ${game.structuresBuilt}`,
    `Final score: ${game.score}`,
    '',
    won ? 'Seven nights, and the Maw itself lies cold. Ashenmoor remembers your name.' : 'The island keeps your fire now. Gather better. Build sooner. Try again.',
  ];
  let y = H / 2 - 52;
  for (const line of lines) { ctx.fillText(line, W / 2, y); y += 28; }
  const pulse = 0.7 + Math.sin(game.time * 3) * 0.3;
  ctx.fillStyle = `rgba(255,217,138,${pulse})`;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('PRESS R TO PLAY AGAIN', W / 2, H / 2 + 130);
}

export { PERKS };
