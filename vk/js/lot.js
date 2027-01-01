/** Разметка парковки перед гаражом: машины ждут в клетках, дорога остаётся проездом. */

export const PARK_GAP = 2.9;
export const PARK_ROW = 3.3;
export const PARK_Z = 10.35;
export const ROAD_Z = 20.2;
export const IN_LANE_Z = 18.85;
export const OUT_LANE_Z = 21.55;
export const DRIVE_Z = 16.45;
export const STALL_DEPTH = 3.25;
export const CAR_HALF = 1.55;

export function parkCapacity(bays, waiting = 0) {
  const posts = Math.max(1, bays || 1);
  const planned = Math.max(6, 5 + posts * 2);
  return Math.max(planned, waiting | 0);
}

export function parkSlots(count) {
  const n = Math.max(1, count | 0);
  const rows = n > 8 ? 2 : 1;
  const cols = Math.ceil(n / rows);
  const start = -((cols - 1) * PARK_GAP) / 2;
  const z0 = rows === 1 ? PARK_Z : 10.15;
  return Array.from({ length: n }, (_, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    return { x: start + col * PARK_GAP, z: z0 + row * PARK_ROW, index: i };
  });
}

export function parkPad(count) {
  const slots = parkSlots(count);
  const xs = slots.map((slot) => slot.x);
  const zs = slots.map((slot) => slot.z);
  const minX = Math.min(...xs) - PARK_GAP / 2;
  const maxX = Math.max(...xs) + PARK_GAP / 2;
  const minZ = Math.min(...zs) - STALL_DEPTH / 2;
  const maxZ = Math.max(...zs) + STALL_DEPTH / 2;
  return {
    x: (minX + maxX) / 2,
    z: (minZ + maxZ) / 2,
    width: Math.max(12, maxX - minX),
    depth: maxZ - minZ,
    minX,
    maxX,
    minZ,
    maxZ,
    slots,
  };
}

export function parkOrder(count) {
  return parkSlots(count).slice().sort((a, b) => Math.abs(a.x) - Math.abs(b.x) || a.z - b.z || a.x - b.x);
}

export function slotOf(index, count) {
  const slots = parkOrder(count);
  return slots[Math.max(0, Math.min(slots.length - 1, index))] || slots[0];
}

export function roadNear(roadWidth) {
  return ROAD_Z - roadWidth / 2;
}
