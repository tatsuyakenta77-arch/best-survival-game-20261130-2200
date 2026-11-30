// Emberwild — the world: terrain, resource nodes and the day/night clock.
// One job: own the ground the game plays on. It knows nothing about the
// player or the wolves, only where things are and what time it is.
import { DAY, NODE, WORLD } from './config.js';
import { clamp, distance, mulberry32, range, rangeInt } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_FLOWER = 'flower';

// Phases of the day, as a fraction of DAY.lengthSeconds.
export const PHASE = { DAY: 'day', DUSK: 'dusk', NIGHT: 'night', DAWN: 'dawn' };

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    day: 1,
    // Seconds into the current day (0..DAY.lengthSeconds).
    time: 8,
    nodes: [],
    pond: null,
    camp: { x: WORLD.width / 2, y: WORLD.height / 2 },
    structures: [], // { kind: 'campfire'|'shelter'|'wall', x, y, ... }
    stats: { gathered: 0, wolvesBeaten: 0, built: 0 },
  };

  // A pond in the north-west, for the world to have water and a landmark.
  world.pond = {
    x: range(rng, 320, 560),
    y: range(rng, 300, 520),
    rx: range(rng, 150, 210),
    ry: range(rng, 100, 140),
  };

  // Scatter nodes, keeping the spawn clearing and the pond clear.
  function clearOf(x, y, minPond) {
    if (distance(x, y, world.camp.x, world.camp.y) < 190) return false;
    const p = world.pond;
    const dx = (x - p.x) / (p.rx + minPond);
    const dy = (y - p.y) / (p.ry + minPond);
    return dx * dx + dy * dy > 1;
  }

  function scatter(kind, count, minPond) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const x = range(rng, 70, WORLD.width - 70);
      const y = range(rng, 70, WORLD.height - 70);
      if (!clearOf(x, y, minPond)) continue;
      if (world.nodes.some((n) => distance(n.x, n.y, x, y) < 74)) continue;
      const base = { kind, x, y, variant: rangeInt(rng, 0, 2), sway: range(rng, 0, Math.PI * 2) };
      if (kind === KIND_TREE) Object.assign(base, { hits: NODE.tree.hits, maxHits: NODE.tree.hits });
      if (kind === KIND_ROCK) Object.assign(base, { hits: NODE.rock.hits, maxHits: NODE.rock.hits });
      if (kind === KIND_BUSH) Object.assign(base, { hits: NODE.bush.hits, maxHits: NODE.bush.hits, berries: NODE.bush.hits });
      world.nodes.push(base);
      placed += 1;
    }
  }

  scatter(KIND_TREE, NODE.count.tree, 60);
  scatter(KIND_ROCK, NODE.count.rock, 60);
  scatter(KIND_BUSH, NODE.count.bush, 60);
  scatter(KIND_FLOWER, NODE.count.flower, 30);
  return world;
}

export function dayFraction(world) {
  return clamp(world.time / DAY.lengthSeconds, 0, 1);
}

export function phaseOf(world) {
  const f = dayFraction(world);
  if (f < DAY.daylightEnd) return PHASE.DAY;
  if (f < DAY.nightStart) return PHASE.DUSK;
  if (f < DAY.nightEnd) return PHASE.NIGHT;
  return PHASE.DAWN;
}

export function isNight(world) {
  return phaseOf(world) === PHASE.NIGHT;
}

// 0 at noon, 1 at the dead of night: how dark the world is.
export function darkness(world) {
  const f = dayFraction(world);
  if (f < DAY.daylightEnd) return 0;
  if (f < DAY.nightStart) return (f - DAY.daylightEnd) / (DAY.nightStart - DAY.daylightEnd) * 0.55;
  if (f < DAY.nightEnd) return 0.55 + ((f - DAY.nightStart) / (DAY.nightEnd - DAY.nightStart)) * 0.4;
  return 0.95 - ((f - DAY.nightEnd) / (1 - DAY.nightEnd)) * 0.95;
}

// Advance the clock; returns true when a new day dawns.
export function advanceClock(world, dt) {
  world.time += dt;
  if (world.time >= DAY.lengthSeconds) {
    world.time -= DAY.lengthSeconds;
    world.day += 1;
    return true;
  }
  return false;
}

// The nearest living node of any kind inside range of (x, y), or null.
export function nearestNode(world, x, y, rangeLimit) {
  let best = null;
  let bestDist = rangeLimit;
  for (const node of world.nodes) {
    if (node.kind === KIND_FLOWER || node.hits <= 0) continue;
    const d = distance(node.x, node.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

export function structureAt(world, x, y, radius) {
  return world.structures.find((s) => distance(s.x, s.y, x, y) < radius + (s.radius || 24));
}

export function nearestCampfire(world, x, y, rangeLimit) {
  let best = null;
  let bestDist = rangeLimit;
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    const d = distance(s.x, s.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

export function hasStructure(world, kind) {
  return world.structures.some((s) => s.kind === kind);
}
