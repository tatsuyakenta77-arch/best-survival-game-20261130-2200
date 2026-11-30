// Emberwild — the staged screenshot scenes behind ?shot=day|dusk|night|dawn.
// Each one sets the real game to a fixed, deterministic state — a moment a
// real playthrough reaches — then the real renderer draws it. The same seed
// always gives the same frame. Nothing here invents pixels: every scene is
// the game's own world, rules and art, frozen at a telling moment.
import { BUILD, DAY } from './config.js';
import { clamp } from './random.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';
import { addMessage, stepGame } from './entities.js';

function placeStructures(game, list) {
  for (const [kind, dx, dy] of list) {
    const spec = BUILD[kind];
    game.world.structures.push({
      kind,
      x: game.player.x + dx,
      y: game.player.y + dy,
      radius: spec.radius,
      lit: kind === 'campfire',
    });
  }
}

function scatterWolves(game, count, radius) {
  const p = game.player;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + 0.5;
    game.wolves.push({
      x: clamp(p.x + Math.cos(a) * radius, 60, 2600 - 60),
      y: clamp(p.y + Math.sin(a) * radius, 60, 1900 - 60),
      health: 52,
      biteTimer: 0,
      howlTimer: 0,
      angle: Math.atan2(p.y - (p.y + Math.sin(a) * radius), p.x - (p.x + Math.cos(a) * radius)),
      stepPhase: i * 1.3,
    });
  }
}

function nearestNodeOf(game, kind) {
  const p = game.player;
  let best = null;
  let bestD = Infinity;
  for (const n of game.world.nodes) {
    if (n.kind !== kind || n.hits <= 0) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

// Move the player next to a tree and take a few real gathering steps, so the
// day scene shows the gather loop mid-swing with wood already in the pack.
function stageDay(game) {
  const tree = nearestNodeOf(game, KIND_TREE);
  const bush = nearestNodeOf(game, KIND_BUSH);
  if (tree) {
    game.player.x = tree.x - 55;
    game.player.y = tree.y + 18;
    game.player.angle = Math.atan2(tree.y - game.player.y, tree.x - game.player.x);
    tree.hits = 1;
    game.player.inventory.wood = 6;
    game.player.inventory.stone = 2;
    game.player.inventory.berry = 3;
    // A few real steps with the action held: the swing and the ring show.
    for (let i = 0; i < 9; i += 1) {
      stepGame(game, 1 / 30, { x: 0, y: 0 }, game.player.angle, true);
    }
    game.score = 12;
  }
  if (bush) bush.berries = 2;
  game.world.time = DAY.lengthSeconds * 0.3; // late morning
  game.player.hunger = 82;
  game.player.health = 100;
  addMessage(game, 'Chop the pine — 3 wood a tree. The night will want a fire.');
  return 'play';
}

function stageDusk(game) {
  game.world.time = DAY.lengthSeconds * 0.68; // dusk, sun low
  game.player.x = game.world.camp.x + 40;
  game.player.y = game.world.camp.y + 90;
  game.player.angle = -Math.PI / 2;
  placeStructures(game, [['campfire', -70, -40], ['shelter', 120, -70], ['wall', -150, 60], ['wall', -110, 100]]);
  game.player.inventory.wood = 11;
  game.player.inventory.stone = 4;
  game.player.inventory.berry = 5;
  game.player.hunger = 74;
  game.player.health = 96;
  game.score = 180;
  addMessage(game, 'Dusk — the camp is ready. Keep the fire between you and the dark.');
  return 'play';
}

function stageNight(game) {
  game.world.time = DAY.lengthSeconds * 0.82; // deep night
  game.player.x = game.world.camp.x;
  game.player.y = game.world.camp.y + 60;
  game.player.angle = Math.PI / 4;
  placeStructures(game, [['campfire', -60, -50], ['shelter', 130, -80], ['wall', -160, 40]]);
  game.player.inventory.wood = 14;
  game.player.inventory.stone = 6;
  game.player.inventory.berry = 4;
  game.player.hunger = 61;
  game.player.health = 78;
  game.score = 320;
  scatterWolves(game, 3, 255);
  addMessage(game, 'Night falls — 3 wolves prowl the dark. Stay near firelight!', 4.5);
  return 'play';
}

function stageDawn(game) {
  game.world.day = 4;
  game.world.time = DAY.lengthSeconds * 0.985; // first light of the winning dawn
  game.player.x = game.world.camp.x + 30;
  game.player.y = game.world.camp.y + 80;
  game.player.angle = -Math.PI / 2;
  placeStructures(game, [['campfire', -70, -40], ['shelter', 120, -70], ['wall', -150, 60], ['wall', -110, 100], ['wall', 190, 40]]);
  game.player.inventory.wood = 18;
  game.player.inventory.stone = 8;
  game.player.inventory.berry = 6;
  game.player.hunger = 88;
  game.player.health = 100;
  game.player.wolvesBeaten = 5;
  game.score = 940;
  addMessage(game, 'Dawn of day 4 — campfire lit, shelter standing. You outlasted the wild.');
  return 'play';
}

/**
 * Set `game` to the named scene (day, dusk, night or dawn; any other name
 * is day) and return the screen to draw. The game runs from a fresh world
 * each time, so the shot is reproducible from its seed alone.
 */
export function stageShot(name, game) {
  game.messages = [];
  if (name === 'dusk') return stageDusk(game);
  if (name === 'night') return stageNight(game);
  if (name === 'dawn') return stageDawn(game);
  return stageDay(game);
}
