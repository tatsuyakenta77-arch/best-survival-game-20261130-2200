// Emberwild — everything the eye sees: the world, the creatures, the
// day/night light and the HUD. One job: draw the game state on a canvas.
// It never changes the simulation.
import { BUILD, DAY, PLAYER, VIEW, WORLD } from './config.js';
import { clamp, distance, lerp, mulberry32 } from './random.js';
import { KIND_BUSH, KIND_FLOWER, KIND_ROCK, KIND_TREE, darkness, dayFraction, phaseOf } from './world.js';

const GRASS_A = '#5d8a3c';
const GRASS_B = '#547e36';
const GRASS_C = '#688f42';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = VIEW.width;
  light.height = VIEW.height;
  const lctx = light.getContext('2d');
  const ground = buildGroundPattern();
  return { canvas, ctx, light, lctx, ground };
}

function buildGroundPattern() {
  const tile = document.createElement('canvas');
  tile.width = 256;
  tile.height = 256;
  const t = tile.getContext('2d');
  const rng = mulberry32(1337);
  t.fillStyle = GRASS_A;
  t.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i += 1) {
    t.fillStyle = rng() < 0.5 ? GRASS_B : GRASS_C;
    t.globalAlpha = 0.25 + rng() * 0.3;
    const s = 2 + rng() * 5;
    t.fillRect(rng() * 256, rng() * 256, s, s);
  }
  t.globalAlpha = 1;
  return tile;
}

function skyTint(world) {
  const f = dayFraction(world);
  if (f < 0.55) return 'rgba(255, 244, 200, 0.05)'; // noon warmth
  if (f < DAY.daylightEnd) return 'rgba(255, 190, 90, 0.10)'; // late afternoon
  if (f < DAY.nightStart) return 'rgba(255, 120, 40, 0.20)'; // dusk
  if (f < DAY.nightEnd) return 'rgba(10, 16, 48, 0.55)'; // night
  return 'rgba(255, 170, 110, 0.16)'; // dawn
}

function drawGround(r, cam, world) {
  const { ctx } = r;
  const pattern = ctx.createPattern(r.ground, 'repeat');
  ctx.fillStyle = pattern;
  ctx.fillRect(cam.x, cam.y, VIEW.width, VIEW.height);
  // Dirt clearing around the spawn camp, with a log pile and stones.
  ctx.fillStyle = '#977950';
  ctx.beginPath();
  ctx.ellipse(world.camp.x, world.camp.y, 105, 76, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(world.camp.x - 78, world.camp.y + 34, 34, 9);
  ctx.fillRect(world.camp.x - 74, world.camp.y + 26, 30, 9);
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.arc(world.camp.x + 62, world.camp.y + 42, 7, 0, Math.PI * 2);
  ctx.arc(world.camp.x + 78, world.camp.y + 30, 5, 0, Math.PI * 2);
  ctx.fill();
  // Pond.
  const p = world.pond;
  ctx.fillStyle = '#3f7fae';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.rx, p.ry, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.ellipse(p.x - p.rx * 0.25, p.y - p.ry * 0.3, p.rx * 0.55, p.ry * 0.28, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // World edge: a ring of dark forest.
  ctx.strokeStyle = '#2c4a1e';
  ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, WORLD.width - 26, WORLD.height - 26);
}

function drawNode(r, node, time) {
  const { ctx } = r;
  const sway = Math.sin(time * 0.9 + node.sway) * 2;
  if (node.kind === KIND_TREE) {
    const h = node.hits / node.maxHits;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(node.x + 6, node.y + 8, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(node.x - 5, node.y - 6, 10, 26);
    const green = h > 0.66 ? '#3f7a2e' : h > 0.33 ? '#4c8a34' : '#5d9a3a';
    ctx.fillStyle = green;
    ctx.beginPath();
    ctx.arc(node.x + sway, node.y - 22, 26, 0, Math.PI * 2);
    ctx.arc(node.x - 14 + sway, node.y - 8, 18, 0, Math.PI * 2);
    ctx.arc(node.x + 14 + sway, node.y - 8, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(node.x - 8 + sway, node.y - 30, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (node.kind === KIND_ROCK) {
    const h = node.hits / node.maxHits;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(node.x + 4, node.y + 8, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = h > 0.5 ? '#8d8d94' : '#a9a9b0';
    ctx.beginPath();
    ctx.moveTo(node.x - 22, node.y + 10);
    ctx.lineTo(node.x - 12, node.y - 16);
    ctx.lineTo(node.x + 8, node.y - 20);
    ctx.lineTo(node.x + 22, node.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(node.x - 12, node.y - 16);
    ctx.lineTo(node.x + 8, node.y - 20);
    ctx.lineTo(node.x + 2, node.y - 4);
    ctx.closePath();
    ctx.fill();
  } else if (node.kind === KIND_BUSH) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(node.x + 3, node.y + 6, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f6b26';
    ctx.beginPath();
    ctx.arc(node.x, node.y - 4, 20, 0, Math.PI * 2);
    ctx.arc(node.x - 14, node.y + 2, 13, 0, Math.PI * 2);
    ctx.arc(node.x + 14, node.y + 2, 13, 0, Math.PI * 2);
    ctx.fill();
    if (node.berries > 0) {
      ctx.fillStyle = '#d63d4e';
      for (let i = 0; i < node.berries * 2; i += 1) {
        const a = (i / (node.berries * 2)) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(node.x + Math.cos(a) * 13, node.y - 4 + Math.sin(a) * 9, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (node.kind === KIND_FLOWER) {
    const colors = ['#e8e36a', '#e89ac0', '#f2f2f2'];
    ctx.fillStyle = colors[node.variant];
    ctx.beginPath();
    ctx.arc(node.x, node.y - 4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3f7a2e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(node.x, node.y);
    ctx.lineTo(node.x, node.y - 5);
    ctx.stroke();
  }
}

function drawStructure(r, s, time) {
  const { ctx } = r;
  if (s.kind === 'campfire') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 8, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a7a80';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 18, s.y + Math.sin(a) * 12, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x - 16, s.y + 8);
    ctx.lineTo(s.x + 16, s.y - 8);
    ctx.moveTo(s.x + 16, s.y + 8);
    ctx.lineTo(s.x - 16, s.y - 8);
    ctx.stroke();
    const flick = Math.sin(time * 11) * 4 + Math.sin(time * 23) * 2;
    ctx.fillStyle = '#ff7a1e';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 26 - flick);
    ctx.quadraticCurveTo(s.x + 12, s.y - 6, s.x, s.y + 2);
    ctx.quadraticCurveTo(s.x - 12, s.y - 6, s.x, s.y - 26 - flick);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 16 - flick * 0.6);
    ctx.quadraticCurveTo(s.x + 7, s.y - 2, s.x, s.y + 2);
    ctx.quadraticCurveTo(s.x - 7, s.y - 2, s.x, s.y - 16 - flick * 0.6);
    ctx.fill();
  } else if (s.kind === 'shelter') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 22, 52, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a5a30';
    ctx.fillRect(s.x - 46, s.y - 34, 8, 58);
    ctx.fillRect(s.x + 38, s.y - 34, 8, 58);
    ctx.fillStyle = '#b07a42';
    ctx.beginPath();
    ctx.moveTo(s.x - 56, s.y - 30);
    ctx.lineTo(s.x + 56, s.y - 30);
    ctx.lineTo(s.x + 40, s.y + 24);
    ctx.lineTo(s.x - 40, s.y + 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7d5a34';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.x - 56, s.y - 30);
    ctx.lineTo(s.x + 56, s.y - 30);
    ctx.stroke();
    // Dark doorway so it reads as a shelter, not a fence.
    ctx.fillStyle = '#2e2118';
    ctx.fillRect(s.x - 10, s.y - 6, 20, 30);
    ctx.fillStyle = '#7d5a34';
    for (let i = -2; i <= 2; i += 1) {
      ctx.fillRect(s.x + i * 20 - 2, s.y - 30, 4, 54);
    }
    ctx.fillStyle = '#5d8a3c';
    ctx.beginPath();
    ctx.arc(s.x - 52, s.y - 32, 12, 0, Math.PI * 2);
    ctx.arc(s.x + 52, s.y - 32, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.kind === 'wall') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 8, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a5a30';
    ctx.fillRect(s.x - 16, s.y - 22, 32, 30);
    ctx.fillStyle = '#6f4525';
    ctx.fillRect(s.x - 16, s.y - 22, 32, 5);
    ctx.fillRect(s.x - 2, s.y - 22, 4, 30);
  }
}

function drawPlayer(r, game, cam) {
  const { ctx } = r;
  const p = game.player;
  const hurt = p.hurtTimer > 0;
  const bob = p.moving ? Math.sin(game.time * 12) * 2 : 0;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.3);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a hooded survivor with a satchel and a hatchet.
  ctx.fillStyle = hurt ? '#c94f3d' : '#3e6b8e';
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f5470';
  ctx.beginPath();
  ctx.arc(0, 2, 19, 0.3, Math.PI - 0.3);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#2b4a63';
  ctx.beginPath();
  ctx.arc(0, -4, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(Math.cos(p.angle) * 4, -4 + Math.sin(p.angle) * 4, 7.5, 0, Math.PI * 2);
  ctx.fill();
  // Eyes look where the player looks.
  ctx.fillStyle = '#1d1d22';
  ctx.beginPath();
  ctx.arc(Math.cos(p.angle) * 7 - 2.5, -5 + Math.sin(p.angle) * 7, 1.6, 0, Math.PI * 2);
  ctx.arc(Math.cos(p.angle) * 7 + 2.5, -5 + Math.sin(p.angle) * 7, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Hatchet, swung by the swing animation.
  const swing = p.swingAnim > 0 ? Math.sin(p.swingAnim * Math.PI) * -1.4 : 0;
  const armAngle = p.angle + swing;
  ctx.save();
  ctx.rotate(armAngle);
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(10, 6);
  ctx.lineTo(30, 6);
  ctx.stroke();
  ctx.fillStyle = '#b9bec8';
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.lineTo(40, 6);
  ctx.lineTo(30, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Lantern glow marker at night (the light itself is drawn in the light pass).
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(-14, 10, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWolf(r, wolf, game) {
  const { ctx } = r;
  const run = Math.sin(wolf.stepPhase) * 3;
  ctx.save();
  ctx.translate(wolf.x, wolf.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(wolf.angle);
  ctx.fillStyle = '#5a5a66';
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears, snout.
  ctx.fillStyle = '#4a4a56';
  ctx.beginPath();
  ctx.arc(20, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, -9);
  ctx.lineTo(18, -18);
  ctx.lineTo(22, -8);
  ctx.moveTo(14, 9);
  ctx.lineTo(18, 18);
  ctx.lineTo(22, 8);
  ctx.fill();
  ctx.fillStyle = '#33333d';
  ctx.beginPath();
  ctx.ellipse(30, 0, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = '#4a4a56';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.quadraticCurveTo(-30, -6 + run, -32, -10 + run);
  ctx.stroke();
  // Legs.
  ctx.strokeStyle = '#3d3d48';
  ctx.lineWidth = 4;
  for (const [lx, ly] of [[-12, -8], [8, -9], [-12, 8], [8, 9]]) {
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + (ly < 0 ? run : -run), ly + (ly < 0 ? 8 : 8));
    ctx.stroke();
  }
  // Glowing eyes — the threat you spot first at night.
  ctx.fillStyle = '#ffcf3d';
  ctx.beginPath();
  ctx.arc(22, -4, 2.8, 0, Math.PI * 2);
  ctx.arc(22, 4, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 207, 61, 0.35)';
  ctx.beginPath();
  ctx.arc(22, -4, 5.5, 0, Math.PI * 2);
  ctx.arc(22, 4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Health bar when hurt.
  if (wolf.health < 52) {
    ctx.rotate(-wolf.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(-18, -26, 36, 5);
    ctx.fillStyle = '#e05252';
    ctx.fillRect(-18, -26, 36 * clamp(wolf.health / 52, 0, 1), 5);
  }
  ctx.restore();
}

function drawLight(r, game, cam) {
  const { ctx, lctx, light } = r;
  const world = game.world;
  const dark = darkness(world);
  lctx.clearRect(0, 0, VIEW.width, VIEW.height);
  lctx.fillStyle = `rgba(8, 12, 34, ${dark * 0.68})`;
  lctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Punch holes of warm light: lantern, campfires, dusk sun.
  lctx.globalCompositeOperation = 'destination-out';
  function hole(x, y, radius, strength) {
    const sx = x - cam.x;
    const sy = y - cam.y;
    const g = lctx.createRadialGradient(sx, sy, 10, sx, sy, radius);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(sx, sy, radius, 0, Math.PI * 2);
    lctx.fill();
  }
  const p = game.player;
  hole(p.x, p.y, 245, 0.95);
  for (const s of world.structures) {
    if (s.kind === 'campfire') hole(s.x, s.y, BUILD.campfire.lightRadius + 40, 1.0);
  }
  lctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(light, 0, 0);
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w * clamp(frac, 0, 1), h, 5);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${icon} ${label} ${Math.ceil(frac * 100)}`, x + 8, y + h / 2 + 0.5);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function drawHUD(r, game) {
  const { ctx } = r;
  const world = game.world;
  const p = game.player;
  // Top-left: health + hunger.
  bar(ctx, 18, 18, 230, 18, p.health / PLAYER.maxHealth, '#d84a4a', 'Health', '♥');
  bar(ctx, 18, 52, 230, 18, p.hunger / PLAYER.maxHunger, '#e8a13a', 'Hunger', '🍖');
  // Top-center: day + clock dial.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, VIEW.width / 2 - 130, 12, 260, 44, 10);
  ctx.fill();
  const f = dayFraction(world);
  const cx = VIEW.width / 2 - 104;
  const cy = 34;
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.stroke();
  const dialAngle = -Math.PI / 2 + f * Math.PI * 2;
  ctx.fillStyle = phaseOf(world) === 'night' ? '#cdd6ff' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(dialAngle) * 13, cy + Math.sin(dialAngle) * 13, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Day ${world.day} / 3`, cx + 24, cy - 1);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  const phaseLabel = { day: 'Daylight — gather', dusk: 'Dusk — get to firelight', night: 'Night — wolves hunt', dawn: 'Dawn' }[phaseOf(world)];
  ctx.fillText(phaseLabel, cx + 24, cy + 15);
  // Top-right: objectives.
  const objectives = [
    { done: world.structures.some((s) => s.kind === 'campfire'), text: 'Light a campfire (1)' },
    { done: world.structures.some((s) => s.kind === 'shelter'), text: 'Build a shelter (2)' },
    { done: world.day >= 4, text: 'Survive 3 nights' },
  ];
  ctx.font = '13px system-ui, sans-serif';
  let oy = 22;
  ctx.textAlign = 'right';
  for (const o of objectives) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(o.text).width + 34;
    roundRect(ctx, VIEW.width - 18 - w, oy - 9, w, 22, 6);
    ctx.fill();
    ctx.fillStyle = o.done ? '#8fe388' : '#fff';
    ctx.fillText(`${o.done ? '✓' : '○'} ${o.text}`, VIEW.width - 26, oy + 2);
    oy += 28;
  }
  ctx.textAlign = 'left';
  // Bottom: inventory hotbar.
  const items = [
    { key: '🪵', label: 'Wood', n: p.inventory.wood },
    { key: '🪨', label: 'Stone', n: p.inventory.stone },
    { key: '🫐', label: 'Berries', n: p.inventory.berry },
  ];
  const bw = 92;
  const bx = (VIEW.width - (bw * 3 + 16)) / 2;
  const by = VIEW.height - 58;
  for (let i = 0; i < items.length; i += 1) {
    const x = bx + i * (bw + 8);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x, by, bw, 40, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`${items[i].key} ${items[i].n}`, x + 10, by + 20);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(items[i].label, x + 52, by + 21);
  }
  // Build choices beside the hotbar.
  const builds = [
    { key: '1', name: 'Campfire', cost: '5🪵 3🪨', on: p.buildChoice === 'campfire' },
    { key: '2', name: 'Shelter', cost: '8🪵', on: p.buildChoice === 'shelter' },
    { key: '3', name: 'Wall', cost: '2🪵', on: p.buildChoice === 'wall' },
  ];
  ctx.font = '12px system-ui, sans-serif';
  for (let i = 0; i < builds.length; i += 1) {
    const x = bx + i * (bw + 8);
    ctx.fillStyle = builds[i].on ? 'rgba(255,210,62,0.85)' : 'rgba(0,0,0,0.45)';
    roundRect(ctx, x, by - 26, bw, 20, 6);
    ctx.fill();
    ctx.fillStyle = builds[i].on ? '#221a05' : '#fff';
    ctx.fillText(`[${builds[i].key}] ${builds[i].name} ${builds[i].cost}`, x + 8, by - 15);
  }
  // Controls hint, bottom-left.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, 14, VIEW.height - 34, 430, 22, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('WASD move · Click gather / fight · E eat berry · 1/2/3 build · M mute', 22, VIEW.height - 22);
  // Score, bottom-right.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, VIEW.width - 138, VIEW.height - 34, 124, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`★ Score ${game.score}`, VIEW.width - 26, VIEW.height - 22);
  ctx.textAlign = 'left';
  // Messages, centre-top under the clock.
  ctx.textAlign = 'center';
  let my = 74;
  for (const m of game.messages) {
    ctx.font = 'bold 14px system-ui, sans-serif';
    const w = ctx.measureText(m.text).width + 24;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, VIEW.width / 2 - w / 2, my, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(m.text, VIEW.width / 2, my + 14);
    my += 32;
  }
  ctx.textAlign = 'left';
}

function drawBuildGhost(r, game, ghost) {
  if (!ghost) return;
  const { ctx } = r;
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = ghost.blocked ? '#d84a4a' : ghost.afford ? '#8fe388' : '#e8a13a';
  ctx.beginPath();
  ctx.arc(ghost.x, ghost.y, ghost.kind === 'shelter' ? 46 : ghost.kind === 'campfire' ? 30 : 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = ghost.blocked ? 'Blocked here' : ghost.afford ? `${ghost.kind} — click to build` : `Need ${ghost.cost.wood}🪵 ${ghost.cost.stone}🪨`;
  ctx.fillText(label, ghost.x, ghost.y - (ghost.kind === 'shelter' ? 56 : 40));
  ctx.textAlign = 'left';
  ctx.restore();
}

function overlayScreen(r, game) {
  const { ctx } = r;
  const world = game.world;
  ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  if (game.screen === 'title') {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('EMBERWILD', VIEW.width / 2, 250);
    ctx.fillStyle = '#fff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Survive the wilds — gather, build, outlast the night.', VIEW.width / 2, 292);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Chop wood · Mine stone · Pick berries · Raise a campfire and a shelter', VIEW.width / 2, 340);
    ctx.fillText('When night falls the wolves come. Firelight is your friend.', VIEW.width / 2, 366);
    ctx.fillStyle = '#8fe388';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Click to begin — survive 3 nights', VIEW.width / 2, 440);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('WASD move · Click gather / fight · E eat berry · 1 Campfire · 2 Shelter · 3 Wall', VIEW.width / 2, 480);
  } else if (game.screen === 'over') {
    ctx.fillStyle = '#e05252';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('THE WILD CLAIMS YOU', VIEW.width / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`You survived ${world.day - 1} ${world.day - 1 === 1 ? 'night' : 'nights'} · Score ${game.score} · ${game.player.wolvesBeaten} wolves driven off`, VIEW.width / 2, 348);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('Press R to try again', VIEW.width / 2, 400);
  } else if (game.screen === 'win') {
    ctx.fillStyle = '#8fe388';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('YOU OUTLASTED THE WILD', VIEW.width / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`3 nights survived · Campfire lit · Shelter standing · Score ${game.score}`, VIEW.width / 2, 348);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('Press R to play again', VIEW.width / 2, 400);
  }
  ctx.textAlign = 'left';
}

export function drawGame(r, game, cam, ghost) {
  const { ctx } = r;
  ctx.save();
  // Screen shake on hurt.
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake * 8, (Math.random() - 0.5) * game.shake * 8);
  }
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawGround(r, cam, game.world);
  const world = game.world;
  // Draw order: structures under nodes under creatures, by y.
  const drawables = [];
  for (const s of world.structures) drawables.push({ y: s.y, fn: () => drawStructure(r, s, game.time) });
  for (const node of world.nodes) drawables.push({ y: node.y, fn: () => drawNode(r, node, game.time) });
  for (const wolf of game.wolves) drawables.push({ y: wolf.y, fn: () => drawWolf(r, wolf, game) });
  drawables.push({ y: game.player.y, fn: () => drawPlayer(r, game, cam) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  // Gather progress ring on the targeted node.
  const p = game.player;
  if (p.gatherTarget && p.gatherTimer > 0) {
    const t = p.gatherTarget;
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 6, 24, -Math.PI / 2, -Math.PI / 2 + (p.gatherTimer * 2.2) * Math.PI * 2);
    ctx.stroke();
  }
  drawBuildGhost(r, game, ghost);
  ctx.restore();
  // Sky tint + night lighting over everything.
  ctx.fillStyle = skyTint(world);
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawLight(r, game, cam);
  // Vignette.
  const vg = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.restore();
  if (game.screen === 'play') drawHUD(r, game);
  else overlayScreen(r, game);
  // Hurt flash.
  if (game.player.hurtTimer > 0) {
    ctx.fillStyle = `rgba(200, 40, 40, ${game.player.hurtTimer * 0.25})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

export function cameraFor(player) {
  return {
    x: clamp(player.x - VIEW.width / 2, -WORLD.margin, WORLD.width - VIEW.width + WORLD.margin),
    y: clamp(player.y - VIEW.height / 2, -WORLD.margin, WORLD.height - VIEW.height + WORLD.margin),
  };
}
