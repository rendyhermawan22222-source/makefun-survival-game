// Day and night on Ashenmoor: one clock, a light level, and the rhythm that
// decides what is safe. Day is for gathering; night is for defending.

import { WORLD } from './config.js';

// `t` counts seconds inside the current day (0 = dawn). `day` counts from 1.
export function createClock() {
  return { t: 8, day: 1, night: false, phase: 'day' };
}

// Advance the clock by dt seconds. Returns 'dusk' | 'dawn' | null on transitions.
export function updateClock(clock, dt) {
  clock.t += dt;
  const cycle = WORLD.dayLength + WORLD.nightLength;
  if (!clock.night && clock.t >= WORLD.dayLength) {
    clock.night = true;
    clock.phase = 'night';
    return 'dusk';
  }
  if (clock.night && clock.t >= cycle) {
    clock.t = 0;
    clock.day += 1;
    clock.night = false;
    clock.phase = 'day';
    return 'dawn';
  }
  return null;
}

// 0 at noon, 1 at deep night. Drives the darkness overlay and creature spawns.
export function darkness(clock) {
  if (!clock.night) {
    const d = clock.t / WORLD.dayLength; // 0 dawn -> 1 dusk
    if (d < 0.75) return 0;
    return (d - 0.75) / 0.25 * 0.45; // dusk creeps in
  }
  const n = (clock.t - WORLD.dayLength) / WORLD.nightLength; // 0 -> 1 through the night
  if (n < 0.12) return 0.45 + n / 0.12 * 0.35;
  if (n > 0.85) return 0.8 - (n - 0.85) / 0.15 * 0.35; // pre-dawn lightens
  return 0.8;
}

// Seconds left in the current phase, for the HUD clock.
export function phaseSecondsLeft(clock) {
  if (!clock.night) return WORLD.dayLength - clock.t;
  return WORLD.dayLength + WORLD.nightLength - clock.t;
}

// Short label for the HUD: "DAY 2 — 0:41 to nightfall".
export function clockLabel(clock) {
  const left = Math.max(0, Math.ceil(phaseSecondsLeft(clock)));
  const mm = Math.floor(left / 60); const ss = String(left % 60).padStart(2, '0');
  return clock.night
    ? `NIGHT ${clock.day} — dawn in ${mm}:${ss}`
    : `DAY ${clock.day} — nightfall in ${mm}:${ss}`;
}
