// Emberwild — the living things and the rules between them: the player,
// the wolves, gathering, building, eating and dying. One job: step the
// simulation forward. It never draws anything.
import { BUILD, DAY, NODE, PLAYER, SCORE, WOLF, WORLD } from './config.js';
import { angleDiff, angleTo, clamp, distance, mulberry32, range } from './random.js';
import {
  KIND_BUSH,
  KIND_ROCK,
  KIND_TREE,
  advanceClock,
  hasStructure,
  isNight,
  nearestCampfire,
  nearestNode,
  phaseOf,
} from './world.js';

export const EVENT_NONE = 0;
export const EVENT_GATHER = 1 << 0;
export const EVENT_EAT = 1 << 1;
export const EVENT_BUILD = 1 << 2;
export const EVENT_WOLF_DOWN = 1 << 3;
export const EVENT_HURT = 1 << 4;
export const EVENT_NEW_DAY = 1 << 5;
export const EVENT_NIGHT = 1 << 6;
export const EVENT_WIN = 1 << 7;
export const EVENT_OVER = 1 << 8;

export function createPlayer(x, y) {
  return {
    x, y,
    angle: -Math.PI / 2, // facing up
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    swingTimer: 0,
    swingAnim: 0,
    eatTimer: 0,
    hurtTimer: 0,
    moving: false,
    gatherTimer: 0,
    gatherTarget: null,
    inventory: { wood: 0, stone: 0, berry: 0 },
    buildChoice: null, // 'campfire' | 'shelter' | 'wall' | null
    wolvesBeaten: 0,
    gathered: 0,
  };
}

export function createGame(seed) {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const game = {
    seed,
    rng,
    world: null, // set by reset()
    player: null,
    wolves: [],
    screen: 'title', // title | play | over | win
    time: 0,
    messages: [], // { text, ttl }
    score: 0,
    nightAnnounced: false,
    won: false,
    over: false,
    muted: false,
    shake: 0,
  };
  game.world = null;
  return game;
}

export function resetGame(game, worldFactory) {
  game.world = worldFactory(game.seed);
  game.player = createPlayer(game.world.camp.x, game.world.camp.y + 60);
  game.wolves = [];
  game.screen = 'play';
  game.time = 0;
  game.messages = [];
  game.score = 0;
  game.nightAnnounced = false;
  game.won = false;
  game.over = false;
  game.shake = 0;
}

export function addMessage(game, text, ttl = 3.2) {
  game.messages.push({ text, ttl });
  if (game.messages.length > 4) game.messages.shift();
}

export function inventoryCount(player, resource) {
  return player.inventory[resource] || 0;
}

export function canAfford(player, cost) {
  return Object.entries(cost).every(([res, n]) => inventoryCount(player, res) >= n);
}

export function payCost(player, cost) {
  for (const [res, n] of Object.entries(cost)) player.inventory[res] -= n;
}

// Where a structure of this kind would land under the cursor (world coords).
export function buildGhost(game, wx, wy) {
  const choice = game.player.buildChoice;
  if (!choice) return null;
  const spec = BUILD[choice];
  const cost = { wood: spec.wood, stone: spec.stone };
  const blocked =
    distance(wx, wy, game.player.x, game.player.y) < 70 ||
    game.world.structures.some((s) => distance(s.x, s.y, wx, wy) < (s.radius || 24) + (spec.radius || 24) + 6) ||
    game.world.nodes.some((n) => n.hits > 0 && n.kind !== 'flower' && distance(n.x, n.y, wx, wy) < 56);
  return { kind: choice, x: wx, y: wy, cost, afford: canAfford(game.player, cost), blocked };
}

export function tryBuild(game, wx, wy) {
  const ghost = buildGhost(game, wx, wy);
  if (!ghost || ghost.blocked || !ghost.afford) return EVENT_NONE;
  payCost(game.player, ghost.cost);
  const spec = BUILD[ghost.kind];
  game.world.structures.push({
    kind: ghost.kind, x: ghost.x, y: ghost.y,
    radius: spec.radius, lit: ghost.kind === 'campfire',
  });
  game.world.stats.built += 1;
  game.score += SCORE.buildBonus;
  addMessage(game, ghost.kind === 'campfire' ? 'Campfire lit — its light keeps the dark back.'
    : ghost.kind === 'shelter' ? 'Shelter raised — a roof for the long nights.'
    : 'Wall raised — wolves will have to go around.');
  return EVENT_BUILD;
}

export function tryEat(game) {
  const player = game.player;
  if (player.eatTimer > 0 || player.inventory.berry <= 0) return EVENT_NONE;
  if (player.hunger >= PLAYER.maxHunger) return EVENT_NONE;
  player.inventory.berry -= 1;
  player.hunger = clamp(player.hunger + PLAYER.berryHeal, 0, PLAYER.maxHunger);
  player.eatTimer = PLAYER.eatCooldown;
  addMessage(game, 'Ate a berry. Sweet, and it keeps the hunger away.');
  return EVENT_EAT;
}

function spawnWolves(game) {
  const count = WOLF.spawnPerNight + Math.max(0, game.world.day - 1);
  const p = game.player;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + game.rng() * 0.8;
    const dist = range(game.rng, 560, 720);
    game.wolves.push({
      x: clamp(p.x + Math.cos(angle) * dist, 60, WORLD.width - 60),
      y: clamp(p.y + Math.sin(angle) * dist, 60, WORLD.height - 60),
      health: WOLF.maxHealth,
      biteTimer: 0,
      howlTimer: range(game.rng, 0, 1.5),
      angle,
      stepPhase: game.rng() * Math.PI * 2,
    });
  }
  addMessage(game, `Night falls — ${count} ${count === 1 ? 'wolf' : 'wolves'} prowl the dark. Stay near firelight!`, 4.5);
}

// One fixed simulation step. `move` is {x, y} in -1..1, `aim` the world
// angle the player faces, `action` true while the mouse / Space is held.
export function stepGame(game, dt, move, aim, action, worldFactory) {
  const world = game.world;
  const player = game.player;
  let events = EVENT_NONE;
  game.time += dt;

  // --- clock ---
  const phaseBefore = phaseOf(world);
  const dawned = advanceClock(world, dt);
  if (dawned) {
    if (world.day >= DAY.winDay && hasStructure(world, 'shelter') && hasStructure(world, 'campfire')) {
      game.screen = 'win';
      game.won = true;
      game.score += SCORE.perDay * 2;
      return EVENT_WIN;
    }
    if (world.day >= DAY.winDay) {
      addMessage(game, 'Dawn of day 4 — but no shelter stands. Build one and survive one more night!', 5);
    } else {
      game.score += SCORE.perDay;
      addMessage(game, `Day ${world.day} dawns. ${DAY.winDay - world.day} ${DAY.winDay - world.day === 1 ? 'night' : 'nights'} left to outlast.`, 4);
    }
    game.nightAnnounced = false;
    events |= EVENT_NEW_DAY;
  }
  if (phaseOf(world) === 'night' && phaseBefore !== 'night' && !game.nightAnnounced) {
    game.nightAnnounced = true;
    spawnWolves(game);
    events |= EVENT_NIGHT;
  }

  // --- player movement ---
  const mx = clamp(move.x, -1, 1);
  const my = clamp(move.y, -1, 1);
  const len = Math.hypot(mx, my);
  player.moving = len > 0.05;
  if (player.moving) {
    const nx = mx / (len || 1);
    const ny = my / (len || 1);
    player.x = clamp(player.x + nx * PLAYER.speed * dt, 24, WORLD.width - 24);
    player.y = clamp(player.y + ny * PLAYER.speed * dt, 24, WORLD.height - 24);
    // Shove out of solid nodes and structures.
    for (const node of world.nodes) {
      if (node.kind === 'flower' || node.hits <= 0) continue;
      const r = node.kind === KIND_TREE ? 30 : node.kind === KIND_ROCK ? 28 : 24;
      const d = distance(player.x, player.y, node.x, node.y);
      if (d < r + PLAYER.radius && d > 0.01) {
        const push = (r + PLAYER.radius - d) / d;
        player.x += (player.x - node.x) * push;
        player.y += (player.y - node.y) * push;
      }
    }
    for (const s of world.structures) {
      const d = distance(player.x, player.y, s.x, s.y);
      const r = (s.radius || 24) + PLAYER.radius;
      if (d < r && d > 0.01) {
        const push = (r - d) / d;
        player.x += (player.x - s.x) * push;
        player.y += (player.y - s.y) * push;
      }
    }
    player.angle = Math.atan2(my, mx);
  }
  if (action && !player.buildChoice) player.angle = aim;

  // --- timers ---
  player.swingTimer = Math.max(0, player.swingTimer - dt);
  player.swingAnim = Math.max(0, player.swingAnim - dt * 3.2);
  player.eatTimer = Math.max(0, player.eatTimer - dt);
  player.hurtTimer = Math.max(0, player.hurtTimer - dt);
  game.shake = Math.max(0, game.shake - dt * 2.4);

  // --- hunger & health ---
  player.hunger = clamp(player.hunger - PLAYER.hungerDrainPerSecond * dt, 0, PLAYER.maxHunger);
  const nearFire = nearestCampfire(world, player.x, player.y, BUILD.campfire.healRadius);
  if (player.hunger <= 0) {
    player.health -= PLAYER.starveDamagePerSecond * dt;
  } else if (player.hunger > 60 && player.health < PLAYER.maxHealth) {
    player.health = clamp(player.health + PLAYER.regenPerSecond * dt, 0, PLAYER.maxHealth);
  }
  if (nearFire && player.health < PLAYER.maxHealth) {
    player.health = clamp(player.health + BUILD.campfire.healPerSecond * dt, 0, PLAYER.maxHealth);
  }

  // --- gathering / swinging ---
  if (action && !player.buildChoice) {
    const target = nearestNode(world, player.x, player.y, PLAYER.gatherRange + 30);
    const inArc = target && Math.abs(angleDiff(player.angle, angleTo(player.x, player.y, target.x, target.y))) < 1.3;
    if (target && inArc) {
      player.gatherTarget = target;
      player.gatherTimer += dt;
      if (player.gatherTimer >= 1 / PLAYER.gatherHitsPerSecond) {
        player.gatherTimer = 0;
        player.swingAnim = 1;
        target.hits -= 1;
        const spec = NODE[target.kind];
        player.inventory[spec.resource] += spec.yieldPerHit;
        player.gathered += spec.yieldPerHit;
        game.score += SCORE.perGather * spec.yieldPerHit;
        world.stats.gathered += spec.yieldPerHit;
        events |= EVENT_GATHER;
      }
    } else {
      player.gatherTarget = null;
      player.gatherTimer = 0;
      if (player.swingTimer <= 0) {
        player.swingTimer = PLAYER.swingCooldown;
        player.swingAnim = 1;
        // Hit wolves in the swing arc.
        for (const wolf of game.wolves) {
          const d = distance(player.x, player.y, wolf.x, wolf.y);
          if (d < PLAYER.swingRange + WOLF.radius) {
            const a = angleTo(player.x, player.y, wolf.x, wolf.y);
            if (Math.abs(angleDiff(player.angle, a)) < PLAYER.swingArc) {
              wolf.health -= PLAYER.swingDamage;
              wolf.x += Math.cos(a) * 26;
              wolf.y += Math.sin(a) * 26;
            }
          }
        }
      }
    }
  } else {
    player.gatherTarget = null;
    player.gatherTimer = 0;
  }

  // --- wolves ---
  for (const wolf of game.wolves) {
    wolf.biteTimer = Math.max(0, wolf.biteTimer - dt);
    wolf.howlTimer = Math.max(0, wolf.howlTimer - dt);
    const d = distance(wolf.x, wolf.y, player.x, player.y);
    const fire = nearestCampfire(world, wolf.x, wolf.y, BUILD.campfire.lightRadius * 0.55);
    const speed = WOLF.speed * (isNight(world) ? WOLF.speedNightBoost : 1) * (fire ? 0.45 : 1);
    if (d < WOLF.aggroRange) {
      const a = angleTo(wolf.x, wolf.y, player.x, player.y);
      wolf.angle = a;
      wolf.x += Math.cos(a) * speed * dt;
      wolf.y += Math.sin(a) * speed * dt;
      wolf.stepPhase += dt * 9;
      if (d < WOLF.biteRange + PLAYER.radius && wolf.biteTimer <= 0) {
        wolf.biteTimer = WOLF.biteCooldown;
        player.health -= WOLF.biteDamage;
        player.hurtTimer = 0.5;
        game.shake = 1;
        addMessage(game, 'A wolf bites! Fight back or get to the firelight.');
        events |= EVENT_HURT;
      }
    } else {
      // Idle prowl: drift in a slow circle.
      wolf.stepPhase += dt * 2;
      wolf.x += Math.cos(wolf.stepPhase * 0.3) * 22 * dt;
      wolf.y += Math.sin(wolf.stepPhase * 0.3) * 22 * dt;
    }
    wolf.x = clamp(wolf.x, 24, WORLD.width - 24);
    wolf.y = clamp(wolf.y, 24, WORLD.height - 24);
  }
  const before = game.wolves.length;
  game.wolves = game.wolves.filter((w) => w.health > 0);
  const beaten = before - game.wolves.length;
  if (beaten > 0) {
    player.wolvesBeaten += beaten;
    game.score += SCORE.perWolf * beaten;
    events |= EVENT_WOLF_DOWN;
    addMessage(game, beaten === 1 ? 'Wolf driven off! +50' : `${beaten} wolves driven off!`);
  }

  // --- daybreak clears the night's wolves ---
  if (phaseOf(world) === 'dawn' && game.wolves.length > 0 && phaseBefore === 'night') {
    game.wolves = [];
    addMessage(game, 'Dawn breaks — the wolves melt back into the trees.', 4);
  }

  // --- messages ---
  for (const m of game.messages) m.ttl -= dt;
  game.messages = game.messages.filter((m) => m.ttl > 0);

  // --- death ---
  if (player.health <= 0) {
    player.health = 0;
    game.screen = 'over';
    game.over = true;
    return events | EVENT_OVER;
  }
  return events;
}
