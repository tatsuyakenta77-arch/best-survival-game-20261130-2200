// Emberwild — tuning and world constants. One job: every number the game
// balances on lives here, so a tweak never hunts through the other files.
export const GAME_TITLE = 'Emberwild';
export const GAME_SUBTITLE = 'Survive the wilds — gather, build, outlast the night.';

export const WORLD = {
  width: 2600,
  height: 1900,
  // How far the camera may show past the world edge.
  margin: 40,
};

export const VIEW = {
  width: 1280,
  height: 800,
};

// A full day lasts this long in seconds; night is the last part of it.
export const DAY = {
  lengthSeconds: 90,
  // Fraction of the day that is daylight (0..1). Dusk starts at 0.62, night at 0.72.
  daylightEnd: 0.62,
  nightStart: 0.72,
  nightEnd: 0.97,
  winDay: 4, // dawn of day 4 is the win
};

export const PLAYER = {
  radius: 20,
  speed: 205, // world units per second
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainPerSecond: 0.55,
  starveDamagePerSecond: 2.5,
  regenPerSecond: 1.5, // while well fed
  campfireHealPerSecond: 2.0,
  swingRange: 78,
  swingArc: 1.9, // radians, centred on aim
  swingDamage: 26,
  swingCooldown: 0.38,
  gatherRange: 86,
  gatherHitsPerSecond: 2.2,
  berryHeal: 26, // hunger restored by eating one berry
  eatCooldown: 0.6,
};

// What a resource node yields per hit and how many hits it takes.
export const NODE = {
  tree: { hits: 3, yieldPerHit: 2, resource: 'wood' },
  rock: { hits: 3, yieldPerHit: 2, resource: 'stone' },
  bush: { hits: 2, yieldPerHit: 2, resource: 'berry' },
  count: { tree: 46, rock: 22, bush: 20, flower: 60 },
};

export const WOLF = {
  radius: 18,
  speed: 148,
  speedNightBoost: 1.18,
  maxHealth: 52,
  biteDamage: 9,
  biteRange: 46,
  biteCooldown: 1.1,
  spawnPerNight: 2, // plus one per day already survived
  aggroRange: 620,
  fleeHealth: 0, // wolves never flee; they die or they bite
};

// Building costs, in resources. A campfire lights the night and heals those
// beside it; a shelter is the win's second half; a wall blocks wolves.
export const BUILD = {
  campfire: { wood: 5, stone: 3, radius: 30, lightRadius: 260, healRadius: 120 },
  shelter: { wood: 8, stone: 0, radius: 46 },
  wall: { wood: 2, stone: 0, radius: 16 },
};

export const SCORE = {
  perWolf: 50,
  perDay: 100,
  perGather: 2,
  buildBonus: 40,
};

export const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  eat: ['KeyE'],
  buildCampfire: ['Digit1'],
  buildShelter: ['Digit2'],
  buildWall: ['Digit3'],
  cancelBuild: ['KeyB', 'Escape'],
  mute: ['KeyM'],
  restart: ['KeyR'],
};
