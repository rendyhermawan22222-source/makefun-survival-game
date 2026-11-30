// The small inventory: 8 hotbar slots, stack counts, and the equipped tool.
// One job: hold items, answer "do I have this", and hand them back.

export const SLOTS = 8;

export function createInventory() {
  return { slots: Array.from({ length: SLOTS }, () => null), selected: 0, tool: null };
}

// Add `count` of `id`; returns the amount that did not fit (0 when all fit).
export function addItem(inv, id, count) {
  let left = count;
  for (const s of inv.slots) {
    if (s && s.id === id) { s.count += left; left = 0; break; }
  }
  if (left > 0) {
    for (const s of inv.slots) {
      if (!s) { inv.slots[inv.slots.indexOf(s)] = { id, count: left }; left = 0; break; }
    }
  }
  return left;
}

// Remove `count` of `id`; returns true when the full amount was removed.
export function removeItem(inv, id, count) {
  let left = count;
  for (let i = 0; i < inv.slots.length && left > 0; i += 1) {
    const s = inv.slots[i];
    if (s && s.id === id) {
      const take = Math.min(s.count, left);
      s.count -= take; left -= take;
      if (s.count <= 0) inv.slots[i] = null;
    }
  }
  return left === 0;
}

export function countOf(inv, id) {
  let n = 0;
  for (const s of inv.slots) if (s && s.id === id) n += s.count;
  return n;
}

export function hasCost(inv, cost) {
  for (const [id, n] of Object.entries(cost)) if (countOf(inv, id) < n) return false;
  return true;
}

export function payCost(inv, cost) {
  for (const [id, n] of Object.entries(cost)) removeItem(inv, id, n);
}

// The item in the selected hotbar slot, or null.
export function selectedItem(inv) {
  return inv.slots[inv.selected] || null;
}

// Total distinct kinds carried, for the HUD line.
export function kindsCarried(inv) {
  const set = new Set();
  for (const s of inv.slots) if (s) set.add(s.id);
  return set.size;
}
