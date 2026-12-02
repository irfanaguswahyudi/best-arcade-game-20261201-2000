import {
  WIDTH, HEIGHT, LIVES, CREDITS, PLAYER, COMBO_WINDOW, MAX_MULTIPLIER,
  ENEMY_TYPES, MITE, CORES, WAVES, BOSSES, FORGE, BOMB, EFFECT_CAPS,
  WAVE_CLEAR_BASE, WAVE_CLEAR_PER_WAVE, NO_HIT_BONUS, WAVE_INTRO_TIME
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE_CLEAR = 4;
export const EVENT_BOSS = 8;
export const EVENT_FORGE = 16;

const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const distanceSquared = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const overlaps = (a, b) => distanceSquared(a, b) <= (a.r + b.r) ** 2;

function segmentHitsCircle(x1, y1, x2, y2, circle, padding) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared > 0
    ? clamp(((circle.x - x1) * dx + (circle.y - y1) * dy) /
      lengthSquared, 0, 1)
    : 0;
  return (circle.x - x1 - dx * t) ** 2 +
    (circle.y - y1 - dy * t) ** 2 <= (circle.r + padding) ** 2;
}

export function createWorld(random) {
  const state = {};
  let events = 0;
  let nextId = 1;

  function sound(audio, method, ...args) {
    try {
      if (audio && typeof audio[method] === 'function') audio[method](...args);
    } catch {
      // Sound is optional; simulation results do not depend on it.
    }
  }

  function log(message) {
    state.log.push(`[${state.waveTime.toFixed(1)}s] ${message}`);
    if (state.log.length > 4) state.log.shift();
  }

  function earnFeat(name) {
    if (state.feats.includes(name)) return;
    state.feats.push(name);
    log(`FEAT: ${name}`);
  }

  function floater(text, x, y, color = '#ffffff', size = 18) {
    state.floaters.push({ x, y, vy: -32, life: 1.15, text, color, size });
    if (state.floaters.length > 96) state.floaters.shift();
  }

  function addScore(amount, x, y, color = '#ffe49a') {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    const points = Math.round(amount);
    state.score += points;
    if (Number.isFinite(x) && Number.isFinite(y)) {
      floater(`+${points}`, x, y, color);
    }
    return points;
  }

  function burst(x, y, color, count = 14, scale = 1) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, TAU);
      const speed = random.range(45, 205) * scale;
      const life = random.range(0.25, 0.7);
      state.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life, maxLife: life, size: random.range(2, 5) * scale, color
      });
    }
    if (state.particles.length > 640) {
      state.particles.splice(0, state.particles.length - 640);
    }
  }

  function scoreFactor() {
    const overdriveLevel = state.coreLevels?.overdrive ?? 0;
    // Timed overdrive multiplies x2/x3; merely owning it keeps a x1.25/x1.5
    // baseline, so the committed build always scores better.
    if (state.cores.overdrive > 0) return state.multiplier * (overdriveLevel >= 2 ? 3 : 2);
    if (overdriveLevel > 0) return state.multiplier * (overdriveLevel >= 2 ? 1.5 : 1.25);
    return state.multiplier;
  }

  function edgePosition() {
    let point = { x: 30, y: 30 };
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const side = random.int(0, 3);
      if (side === 0) point = { x: random.range(30, WIDTH - 30), y: 30 };
      if (side === 1) point = { x: WIDTH - 30, y: random.range(30, HEIGHT - 30) };
      if (side === 2) point = { x: random.range(30, WIDTH - 30), y: HEIGHT - 30 };
      if (side === 3) point = { x: 30, y: random.range(30, HEIGHT - 30) };
      if (distanceSquared(point, state.player) >= 320 ** 2) break;
    }
    return point;
  }

  function spawnEnemy(type, x, y) {
    const definition = type === 'mite' ? MITE : ENEMY_TYPES[type];
    if (!definition) return null;
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      const point = edgePosition();
      x = point.x;
      y = point.y;
    }
    const phase = random.range(0, type === 'wisp' ? 1.8 : TAU);
    const enemy = {
      id: nextId++, type, name: definition.name,
      x: clamp(x, definition.radius + 2, WIDTH - definition.radius - 2),
      y: clamp(y, definition.radius + 2, HEIGHT - definition.radius - 2),
      vx: 0, vy: 0, r: definition.radius, hp: definition.hp,
      maxHp: definition.hp, speed: definition.speed, score: definition.score,
      color: definition.color, shape: definition.shape,
      behavior: definition.behavior, t: 0, phase,
      angle: random.range(0, TAU), shootCd: random.range(0.6, 1.6),
      oreTimer: 4, telegraphT: 0, telegraph: null,
      invuln: type === 'wisp' && phase < 0.6,
      hitFlash: 0, dead: false
    };
    state.enemies.push(enemy);
    return enemy;
  }

  function weightedType(types) {
    const total = types.reduce((sum, entry) => sum + entry.weight, 0);
    let value = random.range(0, total);
    for (const entry of types) {
      value -= entry.weight;
      if (value < 0) return entry.type;
    }
    return types[types.length - 1].type;
  }

  function startWave(n = 1) {
    if (!Number.isInteger(n) || n < 1 || n > WAVES.length || state.over) {
      return false;
    }
    const definition = WAVES[n - 1];
    state.wave = n;
    state.waveIndex = n - 1;
    state.waveKills = 0;
    state.waveTarget = definition.count + (definition.boss ? 1 : 0);
    state.waveHits = 0;
    state.waveOreStart = state.oreCollected;
    state.waveTime = 0;
    state.elapsed = 0;
    state.waveState = 'intro';
    state.won = false;
    state.enemies = [];
    state.bullets = [];
    state.boss = null;
    state.spawnQueue = Array.from({ length: definition.count },
      () => weightedType(definition.types));
    state.spawnTimer = 0.15;
    const oreTarget = Math.min(24, 6 + n * 2);
    state.objectives = [
      { ...definition.objective, have: 0, done: false, failed: false }
    ];
    // Each wave tracks three parallel goals, but never the same one twice:
    // the wave's own objective plus the two it does not already name.
    if (definition.objective.kind !== 'ore') {
      state.objectives.push({
        kind: 'ore', target: oreTarget,
        label: `Collect ${oreTarget} ore shards`,
        have: 0, done: false, failed: false
      });
    }
    if (definition.objective.kind !== 'nohit') {
      state.objectives.push({
        kind: 'nohit', target: 1, label: 'TAKE NO DAMAGE',
        have: 0, done: false, failed: false
      });
    }
    state.player.invuln = Math.max(state.player.invuln, WAVE_INTRO_TIME);
    state.player.fireCd = 0;
    // Permanent baselines: the committed build is always on. An owned
    // AEGIS starts every wave with a charge; an owned NOVA restocks a
    // bomb. A choice deferred earlier reopens at the wave transition.
    if ((state.coreLevels.shield ?? 0) > 0) {
      state.cores.shield = Math.max(Number(state.cores.shield) || 0, 1);
    }
    if ((state.coreLevels.nova ?? 0) > 0) {
      state.bombs = Math.min(BOMB.max, state.bombs + 1);
    }
    if (state.forgeDeferred && !state.forgeChoice) {
      state.forgeChoice = state.forgeDeferred;
      state.forgeDeferred = null;
    }
    log(`WAVE ${String(n).padStart(2, '0')}: ${definition.objective.label}`);
    return true;
  }

  function reset() {
    events = 0;
    nextId = 1;
    Object.assign(state, {
      score: 0, lives: LIVES, credits: CREDITS,
      wave: 0, waveIndex: -1, waveKills: 0, waveTarget: 0,
      ore: 0, forge: 0, forgeNeed: FORGE.oreNeeded,
      combo: 0, comboTimer: 0, multiplier: 1, bombs: BOMB.start,
      cores: {
        rapid: 0, spread: 0, shield: false, magnet: 0, overdrive: 0, nova: 0
      },
      coreLevels: { rapid: 0, spread: 0, shield: 0, magnet: 0, overdrive: 0, nova: 0 },
      forgeChoice: null,
      forgeDeferred: null,
      // Cores passed over are lost for the run: your build is the first
      // three cores you choose; every later forge deepens those three.
      spurned: [],
      creditsUsed: 0,
      recordLabel: null,
      player: {
        x: WIDTH / 2, y: HEIGHT / 2, vx: 0, vy: 0, r: PLAYER.radius,
        angle: -Math.PI / 2, fireCd: 0, invuln: PLAYER.invuln,
        hp: PLAYER.maxHp, maxHp: PLAYER.maxHp, alive: true
      },
      bullets: [], enemies: [], ores: [], particles: [], floaters: [],
      boss: null, objectives: [], feats: [], log: [],
      time: 0, kills: 0, shotsFired: 0, shotsHit: 0, bestCombo: 0,
      bestMultiplier: 1,
      oreCollected: 0, totalCores: 0, lastCore: null, nextCore: null, shake: 0,
      waveClearT: 0, waveBonus: 0, wavesCleared: 0,
      waveState: 'intro', spawnQueue: [], spawnTimer: 0, elapsed: 0,
      waveTime: 0, waveHits: 0, waveOreStart: 0, over: false, won: false,
      deathCause: null
    });
    startWave(1);
    return state;
  }

  function dropOre(x, y, count = 1) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, TAU);
      const speed = random.range(45, 135);
      state.ores.push({
        x: clamp(x + Math.cos(angle) * 8, 6, WIDTH - 6),
        y: clamp(y + Math.sin(angle) * 8, 6, HEIGHT - 6),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        r: 5, value: FORGE.oreValue, t: 0, collected: false
      });
    }
  }

  // Forging is a choice, not a queue: when the forge meter fills, combat
  // freezes and the player picks 1 of 2 offered cores (click or keys 1/2).
  // Levels persist for the run even after a core's timer lapses; re-forging
  // refreshes the timer AND raises the level. A core passed over while
  // unowned is spurned — never offered again this run — so the first three
  // picks commit the build; later forges only deepen those three.
  function offerForgeChoice(audio) {
    if (state.forgeChoice || state.forgeDeferred || state.won) return false;
    const spurned = Array.isArray(state.spurned) ? state.spurned : [];
    const unowned = CORES.filter(core =>
      (state.coreLevels[core.id] ?? 0) <= 0 && !spurned.includes(core.id));
    const owned = CORES.filter(core => (state.coreLevels[core.id] ?? 0) > 0);
    let pool;
    if (unowned.length >= 2) pool = unowned;
    else if (unowned.length === 1) pool = [unowned[0], ...owned];
    else pool = owned.length >= 2 ? owned : CORES;
    const first = pool[random.int(0, pool.length - 1)];
    let second = pool[random.int(0, pool.length - 1)];
    let guard = 0;
    while (second.id === first.id && guard < 8 && pool.length > 1) {
      second = pool[random.int(0, pool.length - 1)];
      guard += 1;
    }
    // Suppress reward-equivalent offers: if BOTH cards would salvage +500
    // (a full AEGIS and a full bomb rack), the choice is no choice — both
    // sides pay the same consolation. Swap the second card for another
    // eligible core so the offer always contains a real decision. (A
    // single capped instant next to a real upgrade is fine: the upgrade
    // is the pick, the +500 is the consolation.)
    const isCappedInstant = (core) =>
      (core.id === 'shield' && (Number(state.cores.shield) || 0) >= 2) ||
      (core.id === 'nova' && state.bombs >= BOMB.max);
    if (isCappedInstant(first) && isCappedInstant(second)) {
      const alt = pool.find(core => core.id !== first.id && core.id !== second.id && !isCappedInstant(core))
        ?? pool.find(core => core.id !== first.id && core.id !== second.id);
      if (alt) second = alt;
    }
    // The offer is QUEUED, not forced: it banks (forgeDeferred) and combat
    // keeps running — nothing freezes until the player opens it with F
    // (or the next wave transition opens it). A threshold never interrupts
    // a hot moment; the bottom bar reads "FORGE BANKED — PRESS F TO CHOOSE".
    state.forgeDeferred = [first, second];
    log('FORGE READY — PRESS F TO CHOOSE');
    sound(audio, 'forge');
    return true;
  }

  function grantCore(core, audio) {
    if (!core) return null;
    state.totalCores += 1;
    const owned = (state.coreLevels[core.id] ?? 0) > 0;
    // A capped instant core is salvaged instead of wasted: a full AEGIS
    // (2 charges) or a full bomb rack (3 bombs) pays +500 points.
    const fullShield = core.id === 'shield' && (Number(state.cores.shield) || 0) >= 2;
    const fullNova = core.id === 'nova' && state.bombs >= BOMB.max;
    if (fullShield || fullNova) {
      addScore(500, state.player.x, state.player.y - 36, core.color);
      floater('SALVAGED +500', state.player.x, state.player.y - 64, core.color, 20);
      log(`${core.name} FULL — SALVAGED +500`);
      sound(audio, 'forge');
      events |= EVENT_FORGE;
      return core;
    }
    // Re-forging a core already owned levels it up instead of wasting it:
    // Lv2+ sharpens the effect (faster fire, wider spread, bigger magnet,
    // stronger overdrive, an extra shield charge) — but only up to the
    // core's effect cap (EFFECT_CAPS). Past the cap a re-forge refreshes
    // the burst instead of pretending to be a stronger level.
    const cap = EFFECT_CAPS[core.id] ?? 99;
    const level = Math.min(cap, (state.coreLevels[core.id] ?? 0) + 1);
    state.coreLevels[core.id] = level;
    state.lastCore = { id: core.id, name: core.name, time: state.time };
    if (core.id === 'shield') {
      state.cores.shield = Math.min(2, (Number(state.cores.shield) || 0) + 1);
    } else if (core.id === 'nova') {
      state.bombs = Math.min(BOMB.max, state.bombs + 1);
    } else {
      state.cores[core.id] = Math.max(state.cores[core.id], core.duration);
    }
    addScore(FORGE.coreBonus, state.player.x, state.player.y - 36, core.color);
    burst(state.player.x, state.player.y, core.color, 24, 1.3);
    floater(
      `${core.name.replace(/ CORE$/, '')}${level > 1 ? ` Lv${level}` : ''} FORGED`,
      state.player.x, state.player.y - 64, core.color, 21
    );
    earnFeat('CORE ONLINE');
    sound(audio, 'forge');
    events |= EVENT_FORGE;
    return core;
  }

  function chooseForge(index, audio) {
    const choice = state.forgeChoice;
    if (!Array.isArray(choice) || !choice.length) return false;
    const picked = Math.max(0, Math.min(choice.length - 1, Math.floor(index) || 0));
    const core = choice[picked];
    const other = choice[1 - picked] ?? choice[0];
    if (!core) return false;
    // A capped instant core salvages instead of leveling; the spurn below
    // still applies because the other core was passed over either way.
    const salvaged = (core.id === 'shield' && (Number(state.cores.shield) || 0) >= 2) ||
      (core.id === 'nova' && state.bombs >= BOMB.max);
    const levelBefore = state.coreLevels[core.id] ?? 0;
    state.forgeChoice = null;
    grantCore(core, audio);
    const levelAfter = state.coreLevels[core.id] ?? 0;
    // The core passed over while unowned is lost for the run.
    if (other && other.id !== core.id && (state.coreLevels[other.id] ?? 0) <= 0) {
      if (!state.spurned.includes(other.id)) state.spurned.push(other.id);
    }
    if (!salvaged) {
      const level = levelAfter;
      // Already at the effect cap: the re-forge refreshed the burst
      // instead of adding a level — say so, don't imply a stronger tier.
      const refreshed = levelBefore > 0 && levelAfter === levelBefore;
      log(`FORGED ${core.name}${level > 1 ? ` Lv${level}` : ''}${refreshed ? ' — BURST REFRESHED' : ''} — CHOSEN OVER ${String(other?.name ?? '—').toUpperCase()}`);
    }
    // A second forge queued behind the first offers its own choice at once.
    if (state.forge >= state.forgeNeed) {
      state.forge -= state.forgeNeed;
      offerForgeChoice(audio);
    }
    return true;
  }

  function collectOre(ore, audio) {
    if (!ore || ore.collected || state.over) return false;
    const index = state.ores.indexOf(ore);
    if (index < 0) return false;
    ore.collected = true;
    state.ores.splice(index, 1);
    state.ore += 1;
    state.oreCollected += 1;
    state.forge += 1;
    addScore(ore.value * scoreFactor(), ore.x, ore.y, '#ffe29a');
    sound(audio, 'pickup');
    // A banked (deferred) forge blocks new offers until it is resolved,
    // so no forge is ever consumed without a choice.
    while (state.forge >= state.forgeNeed && !state.forgeChoice && !state.forgeDeferred) {
      state.forge -= state.forgeNeed;
      offerForgeChoice(audio);
    }
    return true;
  }

  function destroyEnemy(enemy, audio) {
    if (enemy.dead) return;
    enemy.dead = true;
    enemy.hp = 0;
    state.kills += 1;
    state.waveKills += 1;
    state.combo += 1;
    state.comboTimer = COMBO_WINDOW;
    state.multiplier = Math.min(MAX_MULTIPLIER, 1 + Math.floor(state.combo / 3));
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    // bestCombo is the longest kill CHAIN (kills); the highest multiplier
    // reached is tracked separately so the result screen never conflates
    // the two ("x71" is not a multiplier — the multiplier caps at x8).
    state.bestMultiplier = Math.max(state.bestMultiplier ?? 1, state.multiplier);
    addScore(enemy.score * scoreFactor(), enemy.x, enemy.y, enemy.color);
    burst(enemy.x, enemy.y, enemy.color, enemy.isBoss ? 24 : 14,
      enemy.isBoss ? 2.4 : 1);
    sound(audio, 'enemyDie', enemy.r);
    if (state.kills === 1) earnFeat('FIRST SPARK');
    if (state.combo >= 12) earnFeat('CHAIN REACTION');
    if (state.multiplier === MAX_MULTIPLIER) earnFeat('EIGHTFOLD');

    if (enemy.isBoss) {
      state.boss = null;
      state.shake = Math.max(state.shake, 22);
      dropOre(enemy.x, enemy.y, 12);
      for (const bullet of state.bullets) {
        if (!bullet.friendly) bullet.dead = true;
      }
      log(`${enemy.name} DESTROYED`);
      earnFeat(`BROKE ${enemy.name}`);
      return;
    }

    dropOre(enemy.x, enemy.y, enemy.type === 'miner' ? 3 : 1);
    if (enemy.type === 'splitter') {
      const offset = random.range(0, TAU);
      for (let i = 0; i < 3; i += 1) {
        const angle = offset + i * TAU / 3;
        const mite = spawnEnemy('mite',
          enemy.x + Math.cos(angle) * 14,
          enemy.y + Math.sin(angle) * 14);
        mite.vx = Math.cos(angle) * MITE.speed;
        mite.vy = Math.sin(angle) * MITE.speed;
      }
    }
  }

  function damageEnemy(enemy, amount, audio, ignorePhase = false) {
    if (!enemy || enemy.dead || (enemy.invuln && !ignorePhase)) return false;
    // Bosses wear destructible armor: damage chips the armor first. When the
    // last plate breaks the boss is exposed and takes double damage.
    if (enemy.isBoss && enemy.armorHp > 0) {
      const absorbed = Math.min(amount, enemy.armorHp);
      enemy.armorHp -= absorbed;
      enemy.hitFlash = 0.08;
      if (enemy.armorHp === 0 && !enemy.armorBroken) {
        enemy.armorBroken = true;
        floater('ARMOR BREAK', enemy.x, enemy.y - enemy.r - 18, '#ffb020', 24);
        log(`${enemy.name} ARMOR BREAK — core exposed`);
        earnFeat('ARMOR BREAKER');
        sound(audio, 'forge');
      }
      const rest = amount - absorbed;
      if (rest > 0) return damageEnemy(enemy, rest, audio, ignorePhase);
      return true;
    }
    const finalAmount = enemy.isBoss && enemy.armorBroken ? amount * 2 : amount;
    enemy.hp = Math.max(0, enemy.hp - finalAmount);
    enemy.hitFlash = 0.08;
    if (enemy.hp === 0) destroyEnemy(enemy, audio);
    return true;
  }

  function hitPlayer(audio, source) {
    const player = state.player;
    if (state.over || !player.alive || player.invuln > 0) return false;
    if (source) {
      state.deathCause = source.name ?? ENEMY_TYPES[source.type]?.name ??
        (source.type ? String(source.type).toUpperCase() : null) ?? 'RAIDER FIRE';
    }
    if (state.cores.shield) {
      state.cores.shield = Math.max(0, (Number(state.cores.shield) || 0) - 1);
      player.invuln = 0.9;
      state.shake = Math.max(state.shake, 6);
      burst(player.x, player.y, '#83d9ff', 20, 1.3);
      floater('SHIELD', player.x, player.y - 25, '#83d9ff');
      log('AEGIS absorbed the impact');
      sound(audio, 'playerHit');
      return true;
    }

    const brokenChain = state.combo;
    state.lives = Math.max(0, state.lives - 1);
    state.waveHits += 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    if (brokenChain >= 4) {
      floater('CHAIN BROKEN', player.x, player.y - 45, '#ff9d7a', 20);
      log(`CHAIN BROKEN — x${Math.min(MAX_MULTIPLIER, 1 + Math.floor(brokenChain / 3))} lost`);
    }
    state.shake = Math.max(state.shake, 16);
    player.invuln = PLAYER.invuln;
    player.hp = state.lives > 0 ? PLAYER.maxHp : 0;
    burst(player.x, player.y, '#ff926b', 24, 1.5);
    sound(audio, 'playerHit');
    log(`HULL LOST: ${state.lives} hearts remain`);
    events |= EVENT_HIT;
    if (state.lives === 0) {
      player.alive = false;
      state.over = true;
      events |= EVENT_OVER;
      sound(audio, 'gameOver');
      log('ANVIL-9 signal lost');
    }
    return true;
  }

  // Spend one credit to reforge the ship mid-run after a game over.
  // Returns false when there is no credit or the run is not over.
  function continueRun(audio) {
    if (!state.over || state.credits <= 0 || state.won) return false;
    state.credits -= 1;
    state.creditsUsed = (state.creditsUsed ?? 0) + 1;
    state.lives = LIVES;
    state.over = false;
    const player = state.player;
    player.alive = true;
    player.hp = PLAYER.maxHp;
    player.x = WIDTH / 2;
    player.y = HEIGHT * 0.72;
    player.vx = 0;
    player.vy = 0;
    player.invuln = 3;
    state.bullets = state.bullets.filter((bullet) => bullet.friendly);
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.shake = Math.max(state.shake, 10);
    burst(player.x, player.y, '#35f0ff', 28, 1.6);
    log(`CREDIT SPENT — ANVIL-9 REFORGED (${state.credits} left)`);
    sound(audio, 'forge');
    return true;
  }

  function useBomb(audio) {
    if (state.over || !state.player.alive || state.bombs <= 0 ||
      !['fight', 'boss'].includes(state.waveState)) return false;
    state.bombs -= 1;
    state.bullets = state.bullets.filter(bullet => bullet.friendly && !bullet.dead);
    const targets = state.enemies.slice();
    if (state.boss) targets.push(state.boss);
    for (const enemy of targets) damageEnemy(enemy, BOMB.damage, audio, true);
    state.enemies = state.enemies.filter(enemy => !enemy.dead);
    state.shake = Math.max(state.shake, 20);
    burst(state.player.x, state.player.y, '#defaff', 32, 3);
    floater('NOVA', state.player.x, state.player.y - 45, '#defaff', 30);
    log('NOVA discharge');
    sound(audio, 'bomb');
    return true;
  }

  function enemyShot(source, angle, speed, radius = 5, color = '#ff7899') {
    state.bullets.push({
      x: source.x + Math.cos(angle) * (source.r + radius + 1),
      y: source.y + Math.sin(angle) * (source.r + radius + 1),
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      r: radius, friendly: false, damage: 1, life: 7, color, dead: false
    });
  }

  function firePlayer(audio) {
    const player = state.player;
    const spreadLevel = state.coreLevels?.spread ?? 0;
    // Timed spread fires 3-way (5-way at Lv2+); merely owning it keeps a
    // permanent 2-way (3-way at Lv2+) baseline.
    const offsets = state.cores.spread > 0
      ? (spreadLevel >= 2 ? [-0.32, -0.16, 0, 0.16, 0.32] : [-0.18, 0, 0.18])
      : (spreadLevel >= 2 ? [-0.16, 0, 0.16] : spreadLevel === 1 ? [-0.09, 0.09] : [0]);
    for (const offset of offsets) {
      const angle = player.angle + offset;
      state.bullets.push({
        x: player.x + Math.cos(angle) * (player.r + 7),
        y: player.y + Math.sin(angle) * (player.r + 7),
        vx: Math.cos(angle) * PLAYER.bulletSpeed,
        vy: Math.sin(angle) * PLAYER.bulletSpeed,
        r: 4, friendly: true, damage: 1, life: 2,
        color: '#a9f6ff', dead: false
      });
      state.shotsFired += 1;
    }
    sound(audio, 'shoot');
  }

  function nearestTarget() {
    let target = null;
    let nearest = Infinity;
    for (const enemy of state.enemies) {
      if (enemy.dead || enemy.invuln) continue;
      const distance = distanceSquared(enemy, state.player);
      if (distance < nearest) {
        target = enemy;
        nearest = distance;
      }
    }
    if (state.boss && !state.boss.dead &&
      distanceSquared(state.boss, state.player) < nearest) target = state.boss;
    return target;
  }

  function updatePlayer(dt, input, audio, allowFire) {
    const player = state.player;
    const direction = input && typeof input.direction === 'function'
      ? input.direction() : { x: 0, y: 0 };
    let dx = Number.isFinite(direction.x) ? direction.x : 0;
    let dy = Number.isFinite(direction.y) ? direction.y : 0;
    const length = Math.hypot(dx, dy);
    if (length > 1) {
      dx /= length;
      dy /= length;
    }
    const acceleration = 1 - Math.exp(-PLAYER.acceleration * dt);
    player.vx += (dx * PLAYER.speed - player.vx) * acceleration;
    player.vy += (dy * PLAYER.speed - player.vy) * acceleration;
    const x = player.x + player.vx * dt;
    const y = player.y + player.vy * dt;
    player.x = clamp(x, 24, WIDTH - 24);
    player.y = clamp(y, 24, HEIGHT - 24);
    if (x !== player.x) player.vx = 0;
    if (y !== player.y) player.vy = 0;

    const mouse = input && input.mouse ? input.mouse : {};
    const held = Boolean(mouse.down || (input && input.mouseDown));
    const manualAim = Boolean(mouse.moved || held);
    let firing = held;
    if (manualAim) {
      if (Number.isFinite(mouse.x) && Number.isFinite(mouse.y)) {
        player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
      }
    } else {
      // Keyboard-only play remains possible until the mouse is first used.
      const target = nearestTarget();
      firing = Boolean(target);
      if (target) player.angle = Math.atan2(target.y - player.y, target.x - player.x);
    }
    player.fireCd -= dt;
    if (allowFire && firing && player.fireCd <= 0) {
      firePlayer(audio);
      const rapidLevel = state.coreLevels?.rapid ?? 0;
      // Timed rapid fires at x0.55/x0.48/x0.40; merely owning it keeps a
      // permanent x0.92/x0.88/x0.85 baseline.
      const rapidFactor = state.cores.rapid > 0
        ? (rapidLevel >= 3 ? 0.4 : rapidLevel === 2 ? 0.48 : 0.55)
        : (rapidLevel >= 3 ? 0.85 : rapidLevel === 2 ? 0.88 : rapidLevel === 1 ? 0.92 : 1);
      player.fireCd += PLAYER.fireInterval * rapidFactor;
    } else if (!allowFire || !firing) {
      player.fireCd = Math.max(0, player.fireCd);
    }
  }

  function spawnBoss(type, audio) {
    const definition = BOSSES[type];
    state.boss = {
      id: nextId++, type, name: definition.name, isBoss: true,
      x: WIDTH / 2, y: 96, vx: 0, vy: 0, r: definition.r,
      hp: definition.hp, maxHp: definition.hp, score: definition.score,
      armorHp: definition.armorHp, maxArmorHp: definition.armorHp,
      armorBroken: false,
      color: definition.color, shape: definition.shape,
      t: 0, phase: 0, angle: Math.PI / 2, invuln: false, dead: false,
      hitFlash: 0, burstCd: 1.4, chargeCd: 4,
      chargeState: 'idle', chargeTimer: 0, chargeAngle: 0,
      telegraph: null, spiralCd: 0.8, spiralAngle: 0,
      summonCd: 5, aimedCd: 1.4, laserCd: 5.5, laser: null
    };
    state.shake = Math.max(state.shake, 8);
    log(`WARNING: ${definition.name}`);
    sound(audio, 'bossAlarm');
    events |= EVENT_BOSS;
  }

  function spawnQueuedEnemies(dt) {
    const definition = WAVES[state.waveIndex];
    state.spawnTimer -= dt;
    while (state.spawnQueue.length && state.spawnTimer <= 0) {
      spawnEnemy(state.spawnQueue.shift());
      state.spawnTimer += definition.spawnInterval;
    }
  }

  function updateEnemies(dt) {
    const player = state.player;
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      enemy.t += dt;
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      enemy.shootCd -= dt;
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const distance = Math.max(0.001, Math.hypot(dx, dy));
      const nx = dx / distance;
      const ny = dy / distance;
      let vx = nx * enemy.speed;
      let vy = ny * enemy.speed;

      if (enemy.behavior === 'zigzag') {
        const zig = Math.sin(enemy.t * 9 + enemy.phase) * 0.8;
        const scale = enemy.speed / Math.hypot(1, zig);
        vx = (nx - ny * zig) * scale;
        vy = (ny + nx * zig) * scale;
      } else if (enemy.behavior === 'orbit') {
        const correction = clamp((distance - 220) * 0.8, -enemy.speed, enemy.speed);
        vx = nx * correction - ny * enemy.speed;
        vy = ny * correction + nx * enemy.speed;
        if (enemy.shootCd <= 0) {
          enemyShot(enemy, Math.atan2(dy, dx), 235, 5, enemy.color);
          enemy.shootCd += 1.6;
        }
      } else if (enemy.behavior === 'sniper') {
        const approach = distance > 450 ? 1 : distance < 390 ? -1 : 0;
        vx = nx * enemy.speed * approach - ny * enemy.speed * 0.22;
        vy = ny * enemy.speed * approach + nx * enemy.speed * 0.22;
        if (enemy.telegraphT > 0) {
          enemy.telegraphT = Math.max(0, enemy.telegraphT - dt);
          enemy.telegraph.progress = 1 - enemy.telegraphT / 0.7;
          vx *= 0.15;
          vy *= 0.15;
          if (enemy.telegraphT === 0) {
            enemyShot(enemy, enemy.telegraph.angle, 570, 5, '#ff547b');
            enemy.telegraph = null;
            enemy.shootCd = 2.3;
          }
        } else if (enemy.shootCd <= 0) {
          enemy.telegraphT = 0.7;
          enemy.telegraph = {
            x: player.x, y: player.y, angle: Math.atan2(dy, dx),
            duration: 0.7, progress: 0
          };
        }
      } else if (enemy.behavior === 'miner') {
        enemy.angle += Math.sin(enemy.t * 0.8 + enemy.phase) * dt * 0.35;
        vx = Math.cos(enemy.angle) * enemy.speed;
        vy = Math.sin(enemy.angle) * enemy.speed;
        enemy.oreTimer -= dt;
        while (enemy.oreTimer <= 0) {
          dropOre(enemy.x, enemy.y);
          enemy.oreTimer += 4;
        }
      } else if (enemy.behavior === 'phase') {
        enemy.invuln = (enemy.t + enemy.phase) % 1.8 < 0.6;
        enemy.phasing = enemy.invuln;
      }

      const response = 1 - Math.exp(-6 * dt);
      enemy.vx += (vx - enemy.vx) * response;
      enemy.vy += (vy - enemy.vy) * response;
      const x = enemy.x + enemy.vx * dt;
      const y = enemy.y + enemy.vy * dt;
      enemy.x = clamp(x, enemy.r + 2, WIDTH - enemy.r - 2);
      enemy.y = clamp(y, enemy.r + 2, HEIGHT - enemy.r - 2);
      if (enemy.behavior === 'miner') {
        if (x !== enemy.x) {
          enemy.angle = Math.PI - enemy.angle;
          enemy.vx *= -1;
        }
        if (y !== enemy.y) {
          enemy.angle = -enemy.angle;
          enemy.vy *= -1;
        }
      } else {
        enemy.angle = enemy.behavior === 'orbit' ? enemy.t * 3 : Math.atan2(dy, dx);
      }
    }
  }

  function moveBoss(boss, dt, scale = 1) {
    const targetX = WIDTH / 2 + Math.sin(boss.t * 0.38) * 285;
    const targetY = 185 + Math.sin(boss.t * 0.53) * 90;
    boss.vx = clamp((targetX - boss.x) * 1.4, -85, 85) * scale;
    boss.vy = clamp((targetY - boss.y) * 1.4, -65, 65) * scale;
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
  }

  function summonAround(boss, type, count) {
    const offset = random.range(0, TAU);
    for (let i = 0; i < count; i += 1) {
      const angle = offset + i * TAU / count;
      spawnEnemy(type, boss.x + Math.cos(angle) * (boss.r + 32),
        boss.y + Math.sin(angle) * (boss.r + 32));
    }
  }

  function updateSlagMaw(boss, patterns, dt) {
    boss.burstCd -= dt;
    boss.chargeCd -= dt;
    if (boss.burstCd <= 0) {
      for (let i = 0; i < patterns.radialCount; i += 1) {
        enemyShot(boss, boss.t * 0.3 + i * TAU / patterns.radialCount,
          patterns.radialSpeed, 6, '#ffab67');
      }
      boss.burstCd += patterns.radialInterval;
    }

    if (boss.chargeState === 'idle' && boss.chargeCd <= 0) {
      boss.chargeState = 'windup';
      boss.chargeTimer = patterns.chargeTelegraph;
      boss.chargeAngle = Math.atan2(state.player.y - boss.y, state.player.x - boss.x);
      boss.telegraph = {
        x: boss.x, y: boss.y, angle: boss.chargeAngle, progress: 0, length: 600
      };
    }
    if (boss.chargeState === 'windup') {
      boss.vx = 0;
      boss.vy = 0;
      boss.chargeTimer -= dt;
      boss.telegraph.progress = clamp(
        1 - boss.chargeTimer / patterns.chargeTelegraph, 0, 1);
      if (boss.chargeTimer <= 0) {
        boss.chargeState = 'charge';
        boss.chargeTimer = patterns.chargeDuration;
        boss.telegraph = null;
      }
    } else if (boss.chargeState === 'charge') {
      boss.vx = Math.cos(boss.chargeAngle) * patterns.chargeSpeed;
      boss.vy = Math.sin(boss.chargeAngle) * patterns.chargeSpeed;
      boss.x += boss.vx * dt;
      boss.y += boss.vy * dt;
      boss.chargeTimer -= dt;
      if (boss.chargeTimer <= 0) {
        boss.chargeState = 'idle';
        boss.chargeCd = patterns.chargeInterval;
      }
    } else {
      moveBoss(boss, dt);
    }
  }

  function updateRustChoir(boss, patterns, dt) {
    moveBoss(boss, dt);
    boss.spiralCd -= dt;
    while (boss.spiralCd <= 0) {
      enemyShot(boss, boss.spiralAngle, patterns.spiralSpeed, 5, '#db9eff');
      enemyShot(boss, boss.spiralAngle + Math.PI,
        patterns.spiralSpeed, 5, '#a9b5ff');
      boss.spiralAngle += 0.23;
      boss.spiralCd += patterns.spiralInterval;
    }
    boss.summonCd -= dt;
    if (boss.summonCd <= 0) {
      summonAround(boss, 'drone', patterns.droneCount);
      boss.summonCd += patterns.droneInterval;
    }
  }

  function laserHitsPlayer(boss, laser) {
    const dx = state.player.x - boss.x;
    const dy = state.player.y - boss.y;
    const nx = Math.cos(laser.angle);
    const ny = Math.sin(laser.angle);
    const along = dx * nx + dy * ny;
    const across = dx * ny - dy * nx;
    const radius = laser.width / 2 + state.player.r;
    return along >= 0 && along <= laser.length && across * across <= radius * radius;
  }

  function updateAnvilEater(boss, patterns, dt, audio) {
    moveBoss(boss, dt, boss.laser ? 0.2 : 1);
    boss.aimedCd -= dt;
    if (boss.aimedCd <= 0) {
      const angle = Math.atan2(state.player.y - boss.y, state.player.x - boss.x);
      for (let i = 0; i < patterns.spreadCount; i += 1) {
        enemyShot(boss, angle +
          (i - (patterns.spreadCount - 1) / 2) * patterns.spreadAngle,
        patterns.bulletSpeed, 6, '#ff638c');
      }
      boss.aimedCd += patterns.aimedInterval;
    }
    boss.summonCd -= dt;
    if (boss.summonCd <= 0) {
      summonAround(boss, 'splitter', patterns.splitterCount);
      boss.summonCd += patterns.splitterInterval;
    }
    boss.laserCd -= dt;
    if (!boss.laser && boss.laserCd <= 0) {
      const direction = random.chance(0.5) ? 1 : -1;
      boss.laser = {
        x: boss.x, y: boss.y,
        angle: Math.atan2(state.player.y - boss.y, state.player.x - boss.x) -
          direction * patterns.laserSweep / 2,
        length: Math.hypot(WIDTH, HEIGHT), width: patterns.laserWidth,
        age: 0, progress: 0, direction, telegraph: true,
        telegraphT: patterns.laserTelegraph, activeT: patterns.laserDuration
      };
      boss.laserCd = patterns.laserInterval;
    }
    const laser = boss.laser;
    if (!laser) return;
    laser.age += dt;
    laser.x = boss.x;
    laser.y = boss.y;
    laser.telegraphT = Math.max(0, patterns.laserTelegraph - laser.age);
    laser.progress = clamp(laser.age / patterns.laserTelegraph, 0, 1);
    if (laser.telegraphT > 0) return;
    laser.telegraph = false;
    const activeAge = laser.age - patterns.laserTelegraph;
    const activeDt = Math.max(0, Math.min(dt, activeAge));
    laser.angle += laser.direction * patterns.laserSweep *
      activeDt / patterns.laserDuration;
    laser.activeT = Math.max(0, patterns.laserDuration - activeAge);
    if (laser.activeT <= 0) {
      boss.laser = null;
    } else if (laserHitsPlayer(boss, laser)) {
      hitPlayer(audio);
    }
  }

  function updateBoss(dt, audio) {
    const boss = state.boss;
    if (!boss || boss.dead) return;
    boss.t += dt;
    boss.hitFlash = Math.max(0, boss.hitFlash - dt);
    const patterns = BOSSES[boss.type].patterns;
    if (boss.type === 'slag-maw') updateSlagMaw(boss, patterns, dt);
    if (boss.type === 'rust-choir') updateRustChoir(boss, patterns, dt);
    if (boss.type === 'anvil-eater') updateAnvilEater(boss, patterns, dt, audio);
    boss.x = clamp(boss.x, boss.r + 8, WIDTH - boss.r - 8);
    boss.y = clamp(boss.y, boss.r + 8, HEIGHT - boss.r - 8);
    boss.angle = Math.atan2(state.player.y - boss.y, state.player.x - boss.x);
  }

  function updateBullets(dt, audio) {
    for (const bullet of state.bullets) {
      if (bullet.dead) continue;
      const oldX = bullet.x;
      const oldY = bullet.y;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0) {
        bullet.dead = true;
        continue;
      }
      if (bullet.friendly) {
        let target = null;
        for (const enemy of state.enemies) {
          if (enemy.dead || enemy.invuln) continue;
          if (segmentHitsCircle(oldX, oldY, bullet.x, bullet.y, enemy, bullet.r)) {
            target = enemy;
            break;
          }
        }
        if (!target && state.boss && segmentHitsCircle(
          oldX, oldY, bullet.x, bullet.y, state.boss, bullet.r)) {
          target = state.boss;
        }
        if (target && damageEnemy(target, bullet.damage, audio)) {
          bullet.dead = true;
          state.shotsHit += 1;
          burst(bullet.x, bullet.y, target.color, 2, 0.45);
        }
      } else if (state.player.alive && segmentHitsCircle(
        oldX, oldY, bullet.x, bullet.y, state.player, bullet.r)) {
        bullet.dead = true;
        hitPlayer(audio);
      }
      if (bullet.x < -48 || bullet.x > WIDTH + 48 ||
        bullet.y < -48 || bullet.y > HEIGHT + 48) bullet.dead = true;
    }
    state.bullets = state.bullets.filter(bullet => !bullet.dead);
  }

  function resolveContacts(audio) {
    if (state.player.invuln > 0 || !state.player.alive) return;
    for (const enemy of state.enemies) {
      if (!enemy.dead && !enemy.invuln && overlaps(enemy, state.player)) {
        hitPlayer(audio, enemy);
        break;
      }
    }
    if (state.boss && overlaps(state.boss, state.player)) hitPlayer(audio, state.boss);
  }

  function updateOres(dt, audio) {
    const player = state.player;
    const magnet = state.cores.magnet > 0;
    const magnetLevel = state.coreLevels?.magnet ?? 0;
    // Timed magnet pulls at 400/520; merely owning it keeps a 150/220
    // permanent pull.
    const pullRadius = magnet ? (magnetLevel >= 2 ? 520 : 400)
      : (magnetLevel >= 2 ? 220 : magnetLevel === 1 ? 150 : 90);
    const drag = Math.exp(-2.8 * dt);
    for (let i = state.ores.length - 1; i >= 0; i -= 1) {
      const ore = state.ores[i];
      ore.t += dt;
      const dx = player.x - ore.x;
      const dy = player.y - ore.y;
      const distance = Math.hypot(dx, dy);
      ore.vx *= drag;
      ore.vy *= drag;
      if (distance < pullRadius && distance > 0.001 && player.alive) {
        const acceleration = magnet ? 1800 : 950;
        ore.vx += dx / distance * acceleration * dt;
        ore.vy += dy / distance * acceleration * dt;
      }
      const speed = Math.hypot(ore.vx, ore.vy);
      if (speed > 620) {
        ore.vx *= 620 / speed;
        ore.vy *= 620 / speed;
      }
      const oldX = ore.x;
      const oldY = ore.y;
      ore.x = clamp(ore.x + ore.vx * dt, ore.r, WIDTH - ore.r);
      ore.y = clamp(ore.y + ore.vy * dt, ore.r, HEIGHT - ore.r);
      if (player.alive && segmentHitsCircle(
        oldX, oldY, ore.x, ore.y, player, ore.r + 3)) collectOre(ore, audio);
    }
  }

  function updateTimers(dt) {
    state.player.invuln = Math.max(0, state.player.invuln - dt);
    state.shake = Math.max(0, state.shake - dt * 24);
    for (const id of ['rapid', 'spread', 'magnet', 'overdrive']) {
      state.cores[id] = Math.max(0, state.cores[id] - dt);
    }
    if (state.comboTimer > 0) {
      state.comboTimer = Math.max(0, state.comboTimer - dt);
      if (state.comboTimer === 0) {
        state.combo = 0;
        state.multiplier = 1;
      }
    }
  }

  function updateEffects(dt) {
    const drag = Math.exp(-3.2 * dt);
    for (const particle of state.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= drag;
      particle.vy *= drag;
    }
    state.particles = state.particles.filter(particle => particle.life > 0);
    for (const text of state.floaters) {
      text.life -= dt;
      text.y += text.vy * dt;
    }
    state.floaters = state.floaters.filter(text => text.life > 0);
  }

  function updateObjectives(combatCleared) {
    for (const objective of state.objectives) {
      if (objective.kind === 'clear') {
        objective.have = Math.min(objective.target, state.waveKills);
      } else if (objective.kind === 'ore') {
        objective.have = Math.min(objective.target,
          state.oreCollected - state.waveOreStart);
      } else if (objective.kind === 'nohit') {
        objective.failed = state.waveHits > 0;
        objective.have = combatCleared && !objective.failed ? objective.target : 0;
      }
      objective.done = objective.have >= objective.target;
    }
  }

  function finishWave(audio) {
    state.waveState = 'clear';
    state.elapsed = 0;
    state.bullets = [];
    state.player.invuln = Math.max(state.player.invuln, 0.75);
    const bonus = WAVE_CLEAR_BASE + WAVE_CLEAR_PER_WAVE * state.wave;
    state.waveClearT = state.time;
    state.waveBonus = bonus;
    state.wavesCleared = state.wave;
    addScore(bonus, WIDTH / 2, HEIGHT / 2 - 30, '#fff0b0');
    log(`WAVE ${state.wave} CLEAR: +${bonus}`);
    if (state.waveHits === 0) {
      state.waveBonus = bonus + NO_HIT_BONUS;
      addScore(NO_HIT_BONUS, WIDTH / 2, HEIGHT / 2 + 5, '#94ffbc');
      floater('NO HIT', WIDTH / 2, HEIGHT / 2 + 34, '#94ffbc', 22);
      earnFeat('UNSCATHED');
    }
    if (state.wave === WAVES.length) {
      state.won = true;
      // A pending or banked choice must not strand the victory: the run
      // is over, so both are dropped instead of freezing the clear banner.
      state.forgeChoice = null;
      state.forgeDeferred = null;
      earnFeat('NOVA ANVIL');
      log('All twelve waves forged into silence');
    }
    sound(audio, 'waveClear');
    events |= EVENT_WAVE_CLEAR;
  }

  function takeEvents() {
    const result = events;
    events = 0;
    return result;
  }

  function step(dt, input, audio) {
    if (!Number.isFinite(dt) || dt <= 0) return takeEvents();
    // A pending forge choice freezes combat: the player picks first.
    // (Never freezes a won run — the victory must resolve.)
    if (state.forgeChoice && !state.won) return takeEvents();
    state.time += dt;
    state.elapsed += dt;
    state.waveTime += dt;
    if (state.over) {
      state.shake = Math.max(0, state.shake - dt * 24);
      updateEffects(dt);
      return takeEvents();
    }

    updateTimers(dt);
    if (state.waveState === 'intro' && state.elapsed >= WAVE_INTRO_TIME) {
      const definition = WAVES[state.waveIndex];
      state.waveState = definition.boss ? 'boss' : 'fight';
      state.elapsed = 0;
      if (definition.boss) spawnBoss(definition.boss, audio);
    }
    const fighting = state.waveState === 'fight' || state.waveState === 'boss';
    updatePlayer(dt, input, audio, fighting);
    if (fighting) {
      spawnQueuedEnemies(dt);
      updateEnemies(dt);
      updateBoss(dt, audio);
      updateBullets(dt, audio);
      resolveContacts(audio);
      // Defense in depth: anything reduced to 0 HP by any path is destroyed
      // here, so a zero-HP straggler can never block a wave clear.
      for (const enemy of state.enemies) {
        if (!enemy.dead && enemy.hp <= 0) destroyEnemy(enemy, audio);
      }
      if (state.boss && !state.boss.dead && state.boss.hp <= 0) destroyEnemy(state.boss, audio);
      state.enemies = state.enemies.filter(enemy => !enemy.dead);
    }
    if (!state.over) updateOres(dt, audio);

    if (fighting && !state.over) {
      const combatCleared = state.spawnQueue.length === 0 &&
        state.enemies.length === 0 && !state.boss;
      updateObjectives(combatCleared);
      // A missed no-hit bonus resolves as failed rather than blocking progress.
      const goalsResolved = state.objectives.every(
        objective => objective.done || objective.failed);
      if (combatCleared && goalsResolved) finishWave(audio);
    }
    if (state.waveState === 'clear' && state.elapsed >= 2.5) {
      if (state.won) {
        state.over = true;
        events |= EVENT_OVER;
      } else {
        startWave(state.wave + 1);
      }
    }
    updateEffects(dt);
    return takeEvents();
  }

  // Defer a forge choice: bank it, resume combat, pick it up later (F)
  // or at the next wave transition. The banked forge blocks new offers
  // until resolved, so nothing is lost by waiting.
  function deferForge() {
    if (!state.forgeChoice) return false;
    state.forgeDeferred = state.forgeChoice;
    state.forgeChoice = null;
    log('FORGE BANKED — PRESS F TO CHOOSE');
    return true;
  }

  function openDeferredForge() {
    if (!state.forgeDeferred || state.forgeChoice) return false;
    state.forgeChoice = state.forgeDeferred;
    state.forgeDeferred = null;
    return true;
  }

  return { state, reset, startWave, step, spawnEnemy, addScore, useBomb, continueRun, chooseForge, offerForgeChoice, deferForge, openDeferredForge };
}
