/** Сетка пола: свободные точки, обход мебели и короткий путь без прохода сквозь препятствия. */

export const PERSON_RADIUS = 0.38;

export function createFloorNav(cell = 0.34) {
  let blockers = [];
  let bounds = { minX: -10, maxX: 10, minZ: -6, maxZ: 6 };

  function setBounds(next) {
    bounds = { ...next };
  }

  function setBlockers(list) {
    blockers = list || [];
  }

  function inside(x, z) {
    return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
  }

  function hits(x, z, radius = PERSON_RADIUS) {
    if (!inside(x, z)) return true;
    for (const box of blockers) {
      if (x > box.minX - radius && x < box.maxX + radius && z > box.minZ - radius && z < box.maxZ + radius) return true;
    }
    return false;
  }

  function nearestFree(x, z, radius = PERSON_RADIUS) {
    if (!hits(x, z, radius)) return { x, z };
    const step = cell * 0.5;
    for (let ring = 1; ring <= 28; ring++) {
      let best = null;
      let bestDist = Infinity;
      for (let ix = -ring; ix <= ring; ix++) {
        for (let iz = -ring; iz <= ring; iz++) {
          if (Math.max(Math.abs(ix), Math.abs(iz)) !== ring) continue;
          const px = x + ix * step;
          const pz = z + iz * step;
          if (hits(px, pz, radius)) continue;
          const dist = Math.hypot(px - x, pz - z);
          if (dist < bestDist) {
            bestDist = dist;
            best = { x: px, z: pz };
          }
        }
      }
      if (best) return best;
    }
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    return hits(cx, cz, radius) ? { x: bounds.minX + 0.8, z: bounds.maxZ - 0.6 } : { x: cx, z: cz };
  }

  function clearLine(ax, az, bx, bz, radius) {
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(dist / (cell * 0.45)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (hits(ax + (bx - ax) * t, az + (bz - az) * t, radius)) return false;
    }
    return true;
  }

  function keyOf(ix, iz) {
    return `${ix}:${iz}`;
  }

  function findPath(sx, sz, tx, tz, radius = PERSON_RADIUS) {
    const start = nearestFree(sx, sz, radius);
    const goal = nearestFree(tx, tz, radius);
    if (clearLine(start.x, start.z, goal.x, goal.z, radius)) return [goal];

    const minIX = Math.floor(bounds.minX / cell);
    const maxIX = Math.ceil(bounds.maxX / cell);
    const minIZ = Math.floor(bounds.minZ / cell);
    const maxIZ = Math.ceil(bounds.maxZ / cell);
    const toCell = (x, z) => ({
      ix: Math.max(minIX, Math.min(maxIX, Math.round(x / cell))),
      iz: Math.max(minIZ, Math.min(maxIZ, Math.round(z / cell))),
    });
    const from = toCell(start.x, start.z);
    const to = toCell(goal.x, goal.z);
    const open = [{ ix: from.ix, iz: from.iz, g: 0, f: 0 }];
    const came = new Map();
    const best = new Map([[keyOf(from.ix, from.iz), 0]]);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    let found = null;
    let guard = 0;
    while (open.length && guard < 5000) {
      guard += 1;
      open.sort((a, b) => a.f - b.f);
      const cur = open.shift();
      if (cur.ix === to.ix && cur.iz === to.iz) {
        found = cur;
        break;
      }
      for (const [dx, dz] of dirs) {
        const ix = cur.ix + dx;
        const iz = cur.iz + dz;
        if (ix < minIX || ix > maxIX || iz < minIZ || iz > maxIZ) continue;
        const px = ix * cell;
        const pz = iz * cell;
        if (hits(px, pz, radius)) continue;
        if (dx && dz && (hits((cur.ix + dx) * cell, cur.iz * cell, radius) || hits(cur.ix * cell, (cur.iz + dz) * cell, radius))) continue;
        const step = dx && dz ? 1.42 : 1;
        const g = cur.g + step;
        const id = keyOf(ix, iz);
        if (best.has(id) && best.get(id) <= g) continue;
        best.set(id, g);
        came.set(id, cur);
        const h = Math.hypot(ix - to.ix, iz - to.iz);
        open.push({ ix, iz, g, f: g + h });
      }
    }
    if (!found) return [goal];
    const cells = [];
    let walk = found;
    while (walk) {
      cells.push({ x: walk.ix * cell, z: walk.iz * cell });
      walk = came.get(keyOf(walk.ix, walk.iz));
    }
    cells.reverse();
    cells[0] = start;
    cells[cells.length - 1] = goal;
    const pulled = [cells[0]];
    let anchor = 0;
    for (let i = 2; i < cells.length; i++) {
      if (!clearLine(cells[anchor].x, cells[anchor].z, cells[i].x, cells[i].z, radius)) {
        pulled.push(cells[i - 1]);
        anchor = i - 1;
      }
    }
    pulled.push(goal);
    return pulled.filter((point, i) => i === 0 || Math.hypot(point.x - pulled[i - 1].x, point.z - pulled[i - 1].z) > 0.08);
  }

  return { setBounds, setBlockers, hits, nearestFree, findPath, clearLine };
}
