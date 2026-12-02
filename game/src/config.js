export const WIDTH = 1280;
export const HEIGHT = 720;
export const STEP = 1 / 60;
export const LIVES = 3;
export const CREDITS = 3;
export const BEST_KEY = 'nova-anvil-best';
export const BEST_CLEAN_KEY = 'nova-anvil-best-clean';
export const BEST_CLEAR_KEY = 'nova-anvil-best-clear';

export const PLAYER = {
  radius: 16,
  speed: 340,
  acceleration: 14,
  fireInterval: 0.14,
  bulletSpeed: 720,
  maxHp: 1,
  invuln: 2.0
};

export const COMBO_WINDOW = 2.5;
export const MAX_MULTIPLIER = 8;

export const ENEMY_TYPES = {
  drone: {
    name: 'Cinder Drone', hp: 1, speed: 95, radius: 14,
    score: 100, color: '#ff855a', shape: 'diamond', behavior: 'chaser'
  },
  darter: {
    name: 'Needle Darter', hp: 1, speed: 190, radius: 12,
    score: 150, color: '#ffce67', shape: 'arrow', behavior: 'zigzag'
  },
  spinner: {
    name: 'Orbit Spinner', hp: 2, speed: 70, radius: 16,
    score: 200, color: '#ce91ff', shape: 'star', behavior: 'orbit'
  },
  bulwark: {
    name: 'Iron Bulwark', hp: 8, speed: 38, radius: 26,
    score: 400, color: '#b5bccd', shape: 'hexagon', behavior: 'tank'
  },
  splitter: {
    name: 'Fracture Splitter', hp: 3, speed: 80, radius: 18,
    score: 250, color: '#96ec77', shape: 'triangle', behavior: 'split'
  },
  sniper: {
    name: 'Rail Sniper', hp: 2, speed: 60, radius: 15,
    score: 300, color: '#ff658c', shape: 'cross', behavior: 'sniper'
  },
  miner: {
    name: 'Ore Prospector', hp: 2, speed: 55, radius: 15,
    score: 150, color: '#ffc34d', shape: 'pentagon', behavior: 'miner'
  },
  wisp: {
    name: 'Phase Wisp', hp: 2, speed: 120, radius: 13,
    score: 250, color: '#79e8ff', shape: 'ring', behavior: 'phase'
  }
};

// Mites are spawned by splitters and never selected by a wave.
export const MITE = {
  name: 'Slag Mite', hp: 1, speed: 160, radius: 9,
  score: 50, color: '#ccff98', shape: 'triangle', behavior: 'chaser'
};

export const CORES = [
  {
    id: 'rapid', name: 'QUICKFIRE CORE', color: '#fff16b',
    duration: 12, fireIntervalMultiplier: 0.55,
    blurb: 'FIRE FASTER', detail: 'Shot interval x0.55'
  },
  {
    id: 'spread', name: 'TRIDENT CORE', color: '#ff9bdf',
    duration: 12, projectiles: 3,
    blurb: 'FIRE WIDER', detail: '3-way shot'
  },
  {
    id: 'shield', name: 'AEGIS CORE', color: '#83d9ff',
    effect: 'absorb-one-hit',
    blurb: 'ABSORB ONE HIT', detail: 'Blocks a lethal hit'
  },
  {
    id: 'magnet', name: 'GRAVITY CORE', color: '#b9a2ff',
    duration: 12, radius: 400,
    blurb: 'PULL ORE IN', detail: 'Ore vacuum, radius 400'
  },
  {
    id: 'overdrive', name: 'OVERDRIVE CORE', color: '#ff9664',
    duration: 10, scoreMultiplier: 2,
    blurb: 'SCORE x2', detail: 'All points doubled'
  },
  {
    id: 'nova', name: 'NOVA CORE', color: '#f4fcff',
    effect: 'add-bomb',
    blurb: '+1 NOVA BOMB', detail: 'Clears bullets, 60 dmg'
  }
];

export const FORGE = {
  oreNeeded: 24,
  oreValue: 25,
  coreBonus: 1000
};

// Effect tiers: a core's level never exceeds the tier its effects reach.
// Rapid sharpens three times (burst x0.55/0.48/0.40, baseline x0.92/0.88/
// 0.85); spread, magnet and overdrive sharpen twice (5-way/520/x3, baseline
// 3-way/220/x1.5); shield holds at most 2 charges; nova at most 3 bombs.
// Re-forging a maxed core refreshes its burst (timed) or salvages +500
// (instant at cap) — it never pretends to be a stronger level.
export const EFFECT_CAPS = {
  rapid: 3,
  spread: 2,
  shield: 2,
  magnet: 2,
  overdrive: 2,
  nova: 3
};;

export const BOMB = {
  start: 2,
  max: 3,
  damage: 60
};

export const WAVE_CLEAR_BASE = 500;
export const WAVE_CLEAR_PER_WAVE = 100;
export const NO_HIT_BONUS = 1000;
export const WAVE_INTRO_TIME = 1.2;
export const WAVE_CLEAR_TIME = 2.5;

export const WAVES = [
  {
    count: 10,
    name: 'FIRST RING', types: [{ type: 'drone', weight: 1 }],
    spawnInterval: 0.85, boss: null,
    objective: { kind: 'clear', target: 10, label: 'Break the first ring' }
  },
  {
    count: 14,
    name: 'ORE RUSH',
    types: [
      { type: 'drone', weight: 5 }, { type: 'darter', weight: 2 },
      { type: 'miner', weight: 1 }
    ],
    spawnInterval: 0.82, boss: null,
    objective: { kind: 'ore', target: 10, label: 'Collect 10 ore shards' }
  },
  {
    count: 18,
    name: 'CLEAN SWEEP',
    types: [
      { type: 'drone', weight: 4 }, { type: 'darter', weight: 3 },
      { type: 'spinner', weight: 2 }
    ],
    spawnInterval: 0.76, boss: null,
    objective: { kind: 'nohit', target: 1, label: 'Clear without losing a heart' }
  },
  {
    count: 20,
    name: 'SLAG MAW',
    types: [
      { type: 'drone', weight: 5 }, { type: 'darter', weight: 2 },
      { type: 'miner', weight: 1 }
    ],
    spawnInterval: 1.7, boss: 'slag-maw',
    objective: { kind: 'clear', target: 21, label: 'Silence Slag Maw and its escort' }
  },
  {
    count: 24,
    name: 'SPLIT TIDE',
    types: [
      { type: 'splitter', weight: 3 }, { type: 'bulwark', weight: 2 },
      { type: 'miner', weight: 3 }, { type: 'drone', weight: 2 }
    ],
    spawnInterval: 0.7, boss: null,
    objective: { kind: 'ore', target: 18, label: 'Collect 18 ore shards' }
  },
  {
    count: 28,
    name: 'SNIPER NEST',
    types: [
      { type: 'darter', weight: 3 }, { type: 'sniper', weight: 2 },
      { type: 'spinner', weight: 2 }, { type: 'wisp', weight: 2 }
    ],
    spawnInterval: 0.65, boss: null,
    objective: { kind: 'nohit', target: 1, label: 'Keep ANVIL-9 intact' }
  },
  {
    count: 32,
    name: 'RUST SWARM',
    types: [
      { type: 'bulwark', weight: 2 }, { type: 'splitter', weight: 3 },
      { type: 'sniper', weight: 2 }, { type: 'wisp', weight: 3 }
    ],
    spawnInterval: 0.6, boss: null,
    objective: { kind: 'clear', target: 32, label: 'Shatter the iron procession' }
  },
  {
    count: 34,
    name: 'RUST CHOIR',
    types: [
      { type: 'drone', weight: 4 }, { type: 'spinner', weight: 2 },
      { type: 'wisp', weight: 2 }, { type: 'miner', weight: 1 }
    ],
    spawnInterval: 1.65, boss: 'rust-choir',
    objective: { kind: 'clear', target: 35, label: 'Break the Rust Choir' }
  },
  {
    count: 38,
    name: 'IRON HARVEST',
    types: [
      { type: 'miner', weight: 3 }, { type: 'splitter', weight: 3 },
      { type: 'bulwark', weight: 2 }, { type: 'darter', weight: 3 }
    ],
    spawnInterval: 0.55, boss: null,
    objective: { kind: 'ore', target: 28, label: 'Collect 28 ore shards' }
  },
  {
    count: 40,
    name: 'WISP STORM',
    types: [
      { type: 'sniper', weight: 3 }, { type: 'wisp', weight: 3 },
      { type: 'spinner', weight: 2 }, { type: 'darter', weight: 3 }
    ],
    spawnInterval: 0.52, boss: null,
    objective: { kind: 'nohit', target: 1, label: 'Thread the storm without a hit' }
  },
  {
    count: 44,
    name: 'THE LAST BELT',
    types: [
      { type: 'drone', weight: 2 }, { type: 'darter', weight: 3 },
      { type: 'spinner', weight: 2 }, { type: 'bulwark', weight: 2 },
      { type: 'splitter', weight: 3 }, { type: 'sniper', weight: 2 },
      { type: 'miner', weight: 1 }, { type: 'wisp', weight: 3 }
    ],
    spawnInterval: 0.48, boss: null,
    objective: { kind: 'clear', target: 44, label: 'Survive the last belt' }
  },
  {
    count: 46,
    name: 'THE ANVIL EATER',
    types: [
      { type: 'drone', weight: 3 }, { type: 'darter', weight: 2 },
      { type: 'splitter', weight: 2 }, { type: 'wisp', weight: 2 },
      { type: 'miner', weight: 1 }
    ],
    spawnInterval: 1.55, boss: 'anvil-eater',
    objective: { kind: 'clear', target: 47, label: 'End the Anvil Eater' }
  }
];

export const BOSSES = {
  'slag-maw': {
    name: 'SLAG MAW', hp: 220, armorHp: 60, r: 54, radius: 54,
    score: 5000, color: '#ff805b', shape: 'maw',
    patterns: {
      radialInterval: 2.2, radialCount: 14, radialSpeed: 190,
      chargeInterval: 6, chargeTelegraph: 0.75,
      chargeDuration: 0.7, chargeSpeed: 520
    }
  },
  'rust-choir': {
    name: 'RUST CHOIR', hp: 340, armorHp: 90, r: 58, radius: 58,
    score: 8000, color: '#d99aff', shape: 'choir',
    patterns: {
      spiralInterval: 0.15, spiralSpeed: 195,
      droneInterval: 6, droneCount: 3
    }
  },
  'anvil-eater': {
    name: 'ANVIL EATER', hp: 520, armorHp: 130, r: 64, radius: 64,
    score: 12000, color: '#ff547e', shape: 'anvil',
    patterns: {
      aimedInterval: 1.85, spreadCount: 5, spreadAngle: 0.16,
      bulletSpeed: 260, splitterInterval: 7, splitterCount: 2,
      laserInterval: 7, laserTelegraph: 1.2, laserDuration: 1.6,
      laserWidth: 24, laserSweep: 1.05
    }
  }
};
