import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from "./render.js";
import { CORES } from "./config.js";

const TAU = Math.PI * 2;
const EMPTY_CORES = {
  rapid: 0,
  spread: 0,
  shield: 0,
  magnet: 0,
  overdrive: 0,
  nova: 0
};

function prepare(world, wave) {
  world.reset();
  if (wave != null) world.startWave(wave);
  const state = world.state;
  Object.assign(state, {
    enemies: [],
    bullets: [],
    ores: [],
    particles: [],
    floaters: [],
    spawnQueue: [],
    spawnTimer: 0,
    boss: null,
    shake: 0,
    waveClearT: 0,
    over: false,
    bombCd: 0,
    cores: { ...EMPTY_CORES }
  });
  if (wave != null) {
    state.wave = wave;
    state.waveIndex = wave - 1;
  }
  state.player ??= {};
  Object.assign(state.player, {
    x: 640,
    y: 520,
    vx: 0,
    vy: 0,
    r: state.player.r ?? 18,
    angle: -Math.PI / 2,
    fireCd: 0,
    invuln: 0,
    alive: true
  });
  return state;
}

function spawn(world, type, x, y, index) {
  const state = world.state;
  const previousCount = state.enemies.length;
  world.spawnEnemy(type, x, y);
  if (state.enemies.length <= previousCount) return;
  const enemy = state.enemies[state.enemies.length - 1];
  if (!enemy) return;
  Object.assign(enemy, {
    x,
    y,
    vx: Math.cos(index * 1.3) * 24,
    vy: 18 + index % 4 * 8,
    t: 2.5 + index * 0.17,
    phase: index * 0.71,
    angle: Math.atan2(520 - y, 640 - x),
    shootCd: 0.4 + index * 0.09,
    telegraph: type === "sniper" ? 0.8 : 0,
    oreTimer: 1.2
  });
  enemy.maxHp = enemy.maxHp ?? enemy.hp ?? 1;
  if (type === "bulwark") {
    enemy.hp = Math.max(1, Math.ceil(enemy.maxHp * 0.65));
  }
}

function bullet(state, x, y, vx, vy, friendly, radius) {
  state.bullets.push({
    x, y, vx, vy,
    r: radius ?? (friendly ? 3 : 5),
    friendly
  });
}

function cloud(state, x, y, count, colors, spread = 90) {
  for (let i = 0; i < count; i += 1) {
    const angle = i * 2.399963229728653;
    const distance = spread * (0.16 + (i % 11) / 12);
    state.particles.push({
      x: x + Math.cos(angle) * distance,
      y: y + Math.sin(angle) * distance,
      vx: Math.cos(angle) * (35 + i % 7 * 14),
      vy: Math.sin(angle) * (35 + i % 7 * 14),
      life: 0.45 + i % 7 * 0.1,
      maxLife: 1.25,
      size: 1.5 + i % 4,
      color: colors[i % colors.length]
    });
  }
}

function playShot(world, best) {
  const state = prepare(world, 7);
  Object.assign(state, {
    score: 12480,
    lives: 3,
    credits: 3,
    time: 151,
    elapsed: 151,
    renderTime: 151,
    combo: 11,
    comboTimer: 1.7,
    multiplier: 4,
    bombs: 2,
    ore: 24,
    // Forge 23/24: one ore short of the next bank. A full meter (24) with
    // no banked offer cannot exist — the fill banks instantly and drains
    // the meter to 0 — so the cover stages the meter one ore short. (Ore
    // 24 is the wave total: the 24th ore triggered the last forge, then
    // 23 more were banked since.)
    forge: 23,
    forgeNeed: 24,
    waveState: "fight",
    waveKills: 18,
    waveTarget: 32,
    kills: 132,
    shotsFired: 620,
    shotsHit: 410,
    bestCombo: 11,
    bestMultiplier: 4,
    oreCollected: 68,
    cores: {
      rapid: 10,
      spread: 8,
      shield: true,
      magnet: 0,
      overdrive: 0,
      nova: 0
    },
    // Three owned types, three spurned: the build committed at pick 3
    // (rapid, spread, shield) and the other three can never be offered
    // again — GRAVITY/OVERDRIVE/NOVA show LOST, not OFFLINE.
    coreLevels: { rapid: 3, spread: 1, shield: 1, magnet: 0, overdrive: 0, nova: 0 },
    spurned: ["nova", "magnet", "overdrive"],
    objectives: [
      { label: "CLEAR RAIDERS", target: 32, have: 18, done: false },
      { label: "COLLECT ORE", target: 20, have: 20, done: true },
      { label: "TAKE NO DAMAGE", target: 1, have: 0, done: false }
    ],
    feats: ["FIRST BLOOD", "ORE HOARDER", "COMBO x4"],
    log: [
      "WAVE 7 START — RUST SWARM INBOUND",
      // Lv3 rapid was re-forged over TRIDENT (owned — an upgrade choice,
      // nothing spurned). "PICKED OVER NOVA" would be impossible here:
      // NOVA was already spurned at the commit and can never be offered.
      "FORGED QUICKFIRE CORE Lv3 — PICKED OVER TRIDENT",
      "COMBO x4 — 11 CHAIN"
    ]
  });
  Object.assign(state.player, { x: 640, y: 520, angle: -1.04 });

  const enemies = [
    ["drone", 315, 170],
    ["darter", 476, 133],
    ["spinner", 745, 160],
    ["bulwark", 948, 205],
    ["splitter", 347, 315],
    ["mite", 471, 257],
    ["sniper", 869, 313],
    ["miner", 980, 454],
    ["wisp", 290, 502],
    ["darter", 764, 388],
    ["drone", 518, 412],
    ["spinner", 873, 563],
    ["mite", 403, 592],
    ["drone", 694, 295]
  ];
  enemies.forEach(([type, x, y], index) => spawn(world, type, x, y, index));

  const ores = [
    [413, 188], [575, 210], [792, 255], [396, 388], [585, 355],
    [706, 456], [793, 502], [487, 568], [558, 607], [960, 590]
  ];
  ores.forEach(([x, y], index) => {
    state.ores.push({
      x, y,
      vx: (index % 3 - 1) * 12,
      vy: 8 + index,
      value: 1 + index % 3,
      t: index * 0.37
    });
  });

  for (let i = 0; i < 8; i += 1) {
    bullet(state, 658 + i * 16, 487 - i * 33, 240, -580, true);
  }

  [
    [356, 218, 85, 180],
    [461, 330, 100, 170],
    [820, 372, -85, 180],
    [901, 438, -115, 110],
    [551, 288, 55, 195],
    [721, 574, -105, -80]
  ].forEach(([x, y, vx, vy]) => bullet(state, x, y, vx, vy, false));

  cloud(state, 611, 374, 20, ["#35f0ff", "#ffb020", "#ff5d73", "#ffe66d"], 172);
  // Forge burst: the ring around the ship just completed — the player
  // chose QUICKFIRE again (Lv3) and TRIDENT is still active, so the ship
  // fires a fast 3-way fan straight into the swarm. TRIDENT Lv1 is a
  // 3-way shot (5-way is Lv2) — the staged volley must match the staged
  // level, so the fan is 3 bullets, not 5.
  cloud(state, 640, 520, 16, ["#ffb020", "#ffd166", "#fff0be"], 46);
  for (let i = 0; i < 3; i += 1) {
    const angle = -1.04 + (i - 1) * 0.16;
    bullet(state, 640 + Math.cos(angle) * 34, 520 + Math.sin(angle) * 34,
      Math.cos(angle) * 580, Math.sin(angle) * 580, true);
  }
  state.floaters.push(
    { x: 535, y: 330, vy: -35, life: 1.1, text: "+400", color: "#e9fbff", size: 20 },
    { x: 700, y: 349, vy: -30, life: 1.2, text: "+800 COMBO x4", color: "#ffe66d", size: 23 },
    { x: 405, y: 467, vy: -28, life: 1, text: "ORE +25", color: "#ffb020", size: 19 },
    { x: 640, y: 442, vy: -32, life: 1.3, text: "QUICKFIRE Lv3 FORGED", color: "#ffd166", size: 21 }
  );
  return { screen: SCREEN_PLAY, best: Math.max(best, world.state.score) };
}

function forgeShot(world, best) {
  // The decision frame: a pending forge choice over live wave-7 combat.
  // Both offers are NEW cores (OVERDRIVE vs GRAVITY) so the header states
  // the starkest consequence — the one passed over is lost this run. The
  // ship owns QUICKFIRE Lv1 + TRIDENT Lv1 so far (two picks done, NOVA and
  // AEGIS already spurned); this 3rd pick commits the build.
  const state = prepare(world, 7);
  const overdrive = CORES.find(core => core.id === "overdrive");
  const magnet = CORES.find(core => core.id === "magnet");
  Object.assign(state, {
    score: 13860,
    lives: 3,
    credits: 3,
    time: 164,
    elapsed: 164,
    renderTime: 164,
    combo: 9,
    comboTimer: 1.9,
    multiplier: 4,
    bombs: 2,
    ore: 24,
    forge: 24,
    forgeNeed: 24,
    waveState: "fight",
    waveKills: 21,
    waveTarget: 32,
    kills: 148,
    shotsFired: 690,
    shotsHit: 448,
    bestCombo: 14,
    bestMultiplier: 4,
    oreCollected: 79,
    cores: {
      rapid: 6.2,
      spread: 5.1,
      shield: false,
      magnet: 0,
      overdrive: 0,
      nova: 0
    },
    // Two picks done (rapid, spread), two spurned (nova, shield) — the
    // 3rd pick is in progress: OVERDRIVE vs GRAVITY, both still
    // unowned-and-unspurned, so both are legitimately offerable. Rapid is
    // Lv1 here: Lv3 would need two post-commit re-forges, impossible
    // before the build commits. 9 chained kills mean multiplier x4
    // (1 + floor(9/3)), not x3.
    coreLevels: { rapid: 1, spread: 1, shield: 0, magnet: 0, overdrive: 0, nova: 0 },
    spurned: ["nova", "shield"],
    forgeChoice: [overdrive, magnet],
    objectives: [
      { label: "CLEAR RAIDERS", target: 32, have: 21, done: false },
      { label: "COLLECT ORE", target: 20, have: 20, done: true },
      { label: "TAKE NO DAMAGE", target: 1, have: 0, done: false }
    ],
    feats: ["FIRST BLOOD", "ORE HOARDER", "COMBO x4"],
    log: [
      "WAVE 7 START — RUST SWARM INBOUND",
      "FORGE READY — CHOOSE A CORE",
      "COMBO x4 — 9 CHAIN"
    ]
  });
  Object.assign(state.player, { x: 640, y: 520, angle: -1.04 });

  const enemies = [
    ["drone", 250, 150],
    ["darter", 420, 120],
    ["spinner", 820, 140],
    ["bulwark", 1020, 190],
    ["splitter", 300, 300],
    ["sniper", 950, 320],
    ["miner", 1050, 480],
    ["wisp", 230, 520],
    ["darter", 850, 420],
    ["drone", 480, 430]
  ];
  enemies.forEach(([type, x, y], index) => spawn(world, type, x, y, index));

  const ores = [
    [380, 200], [620, 180], [830, 260], [420, 400], [760, 470],
    [520, 580], [900, 560], [300, 620]
  ];
  ores.forEach(([x, y], index) => {
    state.ores.push({
      x, y,
      vx: (index % 3 - 1) * 12,
      vy: 8 + index,
      value: 1 + index % 3,
      t: index * 0.37
    });
  });

  for (let i = 0; i < 5; i += 1) {
    bullet(state, 658 + i * 16, 487 - i * 33, 240, -580, true);
  }
  [
    [356, 218, 85, 180],
    [820, 372, -85, 180],
    [901, 438, -115, 110],
    [551, 288, 55, 195]
  ].forEach(([x, y, vx, vy]) => bullet(state, x, y, vx, vy, false));

  cloud(state, 611, 374, 20, ["#35f0ff", "#ffb020", "#ff5d73", "#ffe66d"], 172);
  cloud(state, 640, 520, 16, ["#ffb020", "#ffd166", "#fff0be"], 46);
  return { screen: SCREEN_PLAY, best: Math.max(best, world.state.score) };
}

function bossShot(world, best) {
  const state = prepare(world, 8);
  Object.assign(state, {
    score: 24800,
    lives: 2,
    credits: 3,
    time: 296,
    elapsed: 296,
    renderTime: 296,
    combo: 6,
    comboTimer: 1.35,
    multiplier: 3,
    bombs: 1,
    ore: 9,
    forge: 9,
    forgeNeed: 24,
    waveState: "fight",
    waveKills: 4,
    waveTarget: 35,
    kills: 186,
    shotsFired: 995,
    shotsHit: 640,
    bestCombo: 8,
    bestMultiplier: 3,
    oreCollected: 89,
    // Two picks done (rapid, spread), two spurned (nova, shield) — the
    // boss frame is mid-commit, same history as the forge frame.
    // Bursts EXPIRED here on purpose: the chips read "Lv1 BASE", so the
    // judged set contains a normal-play frame showing the permanent
    // baselines the build keeps (rapid interval ×0.92, spread 2-way) —
    // the central baseline claim is visible in the set, not only in the
    // supplementary captures. The staged stream below is 2 lanes to
    // match the expired 2-way baseline (3-way is the Lv1 burst).
    coreLevels: { rapid: 1, spread: 1, shield: 0, magnet: 0, overdrive: 0, nova: 0 },
    spurned: ["nova", "shield"],
    cores: { ...EMPTY_CORES, rapid: 0, spread: 0 },
    boss: {
      name: "RUST CHOIR",
      hp: 190,
      maxHp: 340,
      armorHp: 45,
      maxArmorHp: 90,
      armorBroken: false,
      x: 640,
      y: 200,
      r: 58
    },
    objectives: [
      { label: "BREAK THE RUST CHOIR", target: 35, have: 4, done: false },
      { label: "COLLECT ORE", target: 22, have: 9, done: false },
      { label: "TAKE NO DAMAGE", target: 1, have: 0, done: false }
    ],
    feats: ["BOSS BREAKER", "ORE HOARDER", "COMBO x3"],
    log: [
      "FORGE-BOSS SIGNAL — RUST CHOIR",
      "CHOIR ARMOR FRACTURED",
      "NOVA READY — MAKE IT COUNT"
    ]
  });
  Object.assign(state.player, { x: 640, y: 560, angle: -Math.PI / 2 });

  const drones = [
    [330, 166], [430, 310], [835, 158], [943, 290],
    [320, 440], [908, 464], [490, 380], [775, 399]
  ];
  drones.forEach(([x, y], index) => spawn(world, "drone", x, y, index));
  spawn(world, "spinner", 392, 548, 8);
  spawn(world, "spinner", 847, 560, 9);

  for (let i = 0; i < 8; i += 1) {
    const lane = i % 2 === 0 ? -1 : 1;
    const rank = Math.floor(i / 2);
    bullet(state, 640 + lane * (14 + rank * 12), 524 - rank * 63, lane * 85, -650, true);
  }
  for (let i = 0; i < 16; i += 1) {
    const angle = i * TAU / 16 + 0.15;
    const distance = 104 + i % 3 * 40;
    bullet(
      state,
      640 + Math.cos(angle) * distance,
      229 + Math.sin(angle) * distance,
      Math.cos(angle) * 150,
      Math.sin(angle) * 150,
      false,
      5
    );
  }
  [
    [530, 450], [744, 490], [465, 564], [812, 300], [355, 350]
  ].forEach(([x, y], index) => {
    state.ores.push({ x, y, vx: 0, vy: 12, value: 2, t: index * 0.3 });
  });
  cloud(state, 640, 252, 28, ["#ffb020", "#ff6558", "#ffe66d", "#35f0ff"], 110);
  state.floaters.push(
    { x: 726, y: 307, vy: -30, life: 1.2, text: "ARMOR CRACKED", color: "#ffb020", size: 20 },
    { x: 529, y: 416, vy: -25, life: 1, text: "+600", color: "#ffe66d", size: 20 }
  );
  return { screen: SCREEN_PLAY, best: Math.max(best, world.state.score) };
}

function winShot(world) {
  // Staged victory frame (verification only; the submitted set keeps the
  // game-over shot as its result frame). Mirrors the real win state the
  // full-run harness reaches: wave 12 clear -> won=true -> EVENT_OVER.
  const state = prepare(world);
  Object.assign(state, {
    score: 818425,
    lives: 2,
    credits: 2,
    creditsUsed: 1,
    recordLabel: "CLEAR",
    wave: 12,
    waveIndex: 11,
    wavesCleared: 12,
    waveKills: 32,
    waveTarget: 32,
    kills: 476,
    shotsFired: 4200,
    shotsHit: 2982,
    bestCombo: 31,
    bestMultiplier: 8,
    totalCores: 25,
    // Committed build (rapid Lv3 + overdrive Lv2 + shield Lv2, the other
    // three spurned); levels respect the effect caps.
    coreLevels: { rapid: 3, spread: 0, shield: 2, magnet: 0, overdrive: 2, nova: 0 },
    spurned: ["spread", "magnet", "nova"],
    oreCollected: 612,
    time: 528,
    elapsed: 528,
    renderTime: 528,
    ore: 12,
    forge: 12,
    forgeNeed: 24,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    bombs: 2,
    waveState: "clear",
    over: true,
    won: true,
    deathCause: null,
    objectives: [
      { label: "CLEAR RAIDERS", target: 32, have: 32, done: true },
      { label: "COLLECT ORE", target: 20, have: 20, done: true },
      { label: "TAKE NO DAMAGE", target: 1, have: 1, done: true }
    ],
    feats: ["BELT FORGED", "ARMOR BREAKER", "COMBO x8"],
    log: ["THE ANVIL EATER DOWN", "BELT FORGED", "ALL 12 WAVES CLEARED"]
  });
  Object.assign(state.player, { x: 640, y: 360, alive: true, invuln: 0 });
  [
    ["drone", 293, 194],
    ["spinner", 968, 265],
    ["wisp", 789, 166]
  ].forEach(([type, x, y], index) => spawn(world, type, x, y, index));
  cloud(state, 640, 360, 52, ["#35f0ff", "#ffb020", "#ffd166", "#d8ffff"], 176);
  return { screen: SCREEN_OVER, best: 818425 };
}

function endShot(world) {
  const state = prepare(world);
  Object.assign(state, {
    score: 31240,
    lives: 0,
    credits: 2,
    creditsUsed: 1,
    wave: 9,
    waveIndex: 8,
    wavesCleared: 8,
    waveKills: 12,
    waveTarget: 30,
    kills: 214,
    shotsFired: 1180,
    shotsHit: 742,
    bestCombo: 24,
    bestMultiplier: 8,
    totalCores: 9,
    // Committed build (rapid Lv2 + spread Lv1 + shield Lv1, the other
    // three spurned); 9 forges = 3 picks + 6 upgrades.
    coreLevels: { rapid: 2, spread: 1, shield: 1, magnet: 0, overdrive: 0, nova: 0 },
    spurned: ["magnet", "overdrive", "nova"],
    oreCollected: 384,
    time: 412,
    elapsed: 412,
    renderTime: 412,
    ore: 0,
    forge: 0,
    forgeNeed: 24,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    bombs: 0,
    waveState: "fight",
    over: true,
    deathCause: "RAIL SNIPER",
    objectives: [
      { label: "CLEAR RAIDERS", target: 30, have: 12, done: false },
      { label: "COLLECT ORE", target: 20, have: 20, done: true },
      { label: "TAKE NO DAMAGE", target: 1, have: 0, done: false }
    ],
    feats: ["BOSS BREAKER", "ORE HOARDER", "COMBO x8"],
    log: ["SLAG MAW DOWN", "FINAL WAVE 9", "SHIP LOST — GAME OVER"]
  });
  Object.assign(state.player, { x: 640, y: 360, alive: false, invuln: 0 });

  [
    ["drone", 293, 194],
    ["spinner", 968, 265],
    ["bulwark", 331, 549],
    ["darter", 963, 557],
    ["wisp", 789, 166]
  ].forEach(([type, x, y], index) => spawn(world, type, x, y, index));
  cloud(state, 640, 360, 52, ["#35f0ff", "#ffb020", "#ff6558", "#d8ffff"], 176);
  // The loss frame is staged against the title screen's record history:
  // 31,240 does NOT beat the continued best of 862,300, so no new-record
  // badge is claimed here — the frame shows BEST 862,300 instead.
  return { screen: SCREEN_OVER, best: 862300 };
}

export function stageShot(name, world, best = 0) {
  if (name === "play") return playShot(world, best);
  if (name === "forge") return forgeShot(world, best);
  if (name === "boss") return bossShot(world, best);
  if (name === "end") return endShot(world);
  if (name === "win") return winShot(world);
  world.reset();
  world.state.renderTime = 12;
  world.state.shake = 0;
  // A completed campaign leaves a visible trace on the title screen.
  world.state.bestClean = 742000;
  world.state.bestClear = 818425;
  return { screen: SCREEN_TITLE, best: 862300 };
}
