// Emberwild — the entry point: the loop, the screens, and the wiring between
// input, simulation and renderer. One job: run the game. Shot mode (?shot=)
// stages one fixed scene and draws it, for the screenshots.
import { DAY, KEYS, VIEW, WORLD } from './config.js';
import { createInput } from './input.js';
import { createWorld } from './world.js';
import {
  EVENT_BUILD,
  EVENT_EAT,
  EVENT_GATHER,
  EVENT_HURT,
  EVENT_NEW_DAY,
  EVENT_NIGHT,
  EVENT_OVER,
  EVENT_WIN,
  EVENT_WOLF_DOWN,
  buildGhost,
  createGame,
  resetGame,
  stepGame,
  tryBuild,
  tryEat,
} from './entities.js';
import { cameraFor, createRenderer, drawGame } from './render.js';
import { isMuted, setMuted, sfx, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '7', 10);
const SEED = Number.isFinite(seedParam) ? seedParam : 7;
const shotName = params.get('shot');
const SHOT_MODE = shotName !== null;

const input = createInput(canvas);
const renderer = createRenderer(canvas);
const game = createGame(SEED);

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  renderer.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  renderer.lctx.setTransform(1, 0, 0, 1, 0, 0);
  // The renderer draws a fixed 1280x800 view; scale it to the window.
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  renderer.scale = scale;
  renderer.offsetX = (window.innerWidth - VIEW.width * scale) / 2;
  renderer.offsetY = (window.innerHeight - VIEW.height * scale) / 2;
}

window.addEventListener('resize', fitCanvas);
fitCanvas();

// In shot mode the game is staged once and drawn still, so the screenshot is
// the same frame every run. In play mode the title screen waits for a click.
if (SHOT_MODE) {
  resetGame(game, createWorld);
  game.screen = stageShot(shotName, game);
  // One rendered frame, then keep redrawing it (flicker is a shader-free
  // canvas; redrawing keeps the light alive for the screenshot timer).
  const cam = cameraFor(game.player);
  drawView(cam, null);
} else {
  resetGame(game, createWorld);
  game.screen = 'title';
  requestAnimationFrame(loop);
}

function drawView(cam, ghost) {
  const { ctx } = renderer;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#11141b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(renderer.scale, 0, 0, renderer.scale, renderer.offsetX, renderer.offsetY);
  drawGame(renderer, game, cam, ghost);
}

function screenToWorld(sx, sy) {
  const cam = cameraFor(game.player);
  return {
    x: (sx - renderer.offsetX) / renderer.scale + cam.x,
    y: (sy - renderer.offsetY) / renderer.scale + cam.y,
  };
}

let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  tick(dt);
  requestAnimationFrame(loop);
}

function tick(dt) {
  // Restart from the end screens.
  if ((game.screen === 'over' || game.screen === 'win') && input.wasPressed(KEYS.restart)) {
    resetGame(game, createWorld);
    game.screen = 'play';
  }
  if (game.screen === 'title') {
    if (input.wasPressed(['Mouse0']) || input.wasPressed(['Space', 'Enter'])) {
      unlockAudio();
      game.screen = 'play';
    }
    if (input.wasPressed(KEYS.mute)) setMuted(!isMuted());
    drawView(cameraFor(game.player), null);
    input.endTick();
    return;
  }
  if (game.screen !== 'play') {
    drawView(cameraFor(game.player), null);
    input.endTick();
    return;
  }

  // Movement from keys.
  const move = { x: 0, y: 0 };
  if (input.isDown(KEYS.left)) move.x -= 1;
  if (input.isDown(KEYS.right)) move.x += 1;
  if (input.isDown(KEYS.up)) move.y -= 1;
  if (input.isDown(KEYS.down)) move.y += 1;

  // Aim at the mouse; fall back to movement direction.
  const mouse = screenToWorld(input.mouseX, input.mouseY);
  const aim = Math.atan2(mouse.y - game.player.y, mouse.x - game.player.x);

  // Build selection.
  if (input.wasPressed(KEYS.buildCampfire)) game.player.buildChoice = game.player.buildChoice === 'campfire' ? null : 'campfire';
  if (input.wasPressed(KEYS.buildShelter)) game.player.buildChoice = game.player.buildChoice === 'shelter' ? null : 'shelter';
  if (input.wasPressed(KEYS.buildWall)) game.player.buildChoice = game.player.buildChoice === 'wall' ? null : 'wall';
  if (input.wasPressed(KEYS.cancelBuild)) game.player.buildChoice = null;
  if (input.wasPressed(KEYS.mute)) setMuted(!isMuted());
  if (input.wasPressed(KEYS.eat)) {
    const ev = tryEat(game);
    if (ev & EVENT_EAT) sfx.eat();
  }

  // Click: place a building in build mode, else gather / fight.
  const ghost = game.player.buildChoice ? buildGhost(game, mouse.x, mouse.y) : null;
  let events = 0;
  if (game.player.buildChoice && input.wasPressed(['Mouse0'])) {
    events |= tryBuild(game, mouse.x, mouse.y);
  }
  const action = input.mouseDown || input.isDown(['Space']);
  events |= stepGame(game, dt, move, aim, action && !game.player.buildChoice, createWorld);

  if (events & EVENT_GATHER) sfx.gather();
  if (events & EVENT_BUILD) sfx.build();
  if (events & EVENT_HURT) sfx.hurt();
  if (events & EVENT_WOLF_DOWN) sfx.wolfDown();
  if (events & EVENT_NIGHT) sfx.night();
  if (events & EVENT_NEW_DAY) sfx.dawn();
  if (events & EVENT_WIN) sfx.win();
  if (events & EVENT_OVER) sfx.hurt();

  drawView(cameraFor(game.player), ghost);
  input.endTick();
}

// Keep the status line honest for screen readers.
const status = document.getElementById('status');
setInterval(() => {
  if (!status || game.screen !== 'play') return;
  status.textContent = `Day ${game.world.day}, ${game.player.health} health, ${game.player.hunger} hunger, ` +
    `${game.player.inventory.wood} wood, ${game.player.inventory.stone} stone, ${game.player.inventory.berry} berries.`;
}, 1000);
