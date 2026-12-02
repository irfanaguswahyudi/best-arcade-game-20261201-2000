import { STEP, BEST_KEY, BEST_CLEAN_KEY, BEST_CLEAR_KEY, ENEMY_TYPES, BOSSES } from "./config.js";
import { createRandom } from "./random.js";
import {
  ACTION_CONFIRM,
  ACTION_PAUSE,
  ACTION_BOMB,
  ACTION_MUTE,
  ACTION_CONTINUE,
  ACTION_PICK_1,
  ACTION_PICK_2,
  ACTION_CLICK,
  ACTION_DEFER,
  ACTION_OPEN_FORGE,
  createInput
} from "./input.js";
import { createAudio } from "./audio.js";
import { createWorld, EVENT_OVER } from "./world.js";
import {
  createRenderer,
  SCREEN_TITLE,
  SCREEN_PLAY,
  SCREEN_PAUSED,
  SCREEN_OVER
} from "./render.js";
import { stageShot } from "./shots.js";

const MAX_FRAME = 0.25;
const canvas = document.getElementById("game");
const status = document.getElementById("status");
const params = new URLSearchParams(window.location.search);

function number(value, fallback = 0) {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
}

function readBest(key = BEST_KEY) {
  try {
    return Math.max(0, Math.floor(number(localStorage.getItem(key))));
  } catch {
    return 0;
  }
}

function saveBest(value, key = BEST_KEY) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    return;
  }
}

const suppliedSeed = params.get("seed");
const seed = suppliedSeed !== null && Number.isFinite(Number(suppliedSeed))
  ? Number(suppliedSeed) >>> 0
  : (Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0;

const world = createWorld(createRandom(seed));
window.__novaWorld = world; // debug hook for play-testing (read-only state view)
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();
const stepInput = Object.create(input);
stepInput.takeActions = () => 0;

let best = readBest();
let bestClean = readBest(BEST_CLEAN_KEY);
let bestClear = readBest(BEST_CLEAR_KEY);
let audioUnlocked = false;

function unlockAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  window.removeEventListener("pointerdown", unlockAudio, true);
  window.removeEventListener("keydown", unlockAudio, true);
  try {
    const pending = audio.unlock();
    if (pending && typeof pending.catch === "function") pending.catch(() => {});
  } catch {
    return;
  }
}

window.addEventListener("pointerdown", unlockAudio, { capture: true });
window.addEventListener("keydown", unlockAudio, { capture: true });

function announce(message) {
  if (status) status.textContent = message;
}

function hasAction(actions, action) {
  if (typeof actions === "number" && typeof action === "number") {
    return (actions & action) !== 0;
  }
  if (actions instanceof Set) return actions.has(action);
  if (Array.isArray(actions)) return actions.includes(action);
  return Boolean(actions && actions[action]);
}

function lookup(collection, id) {
  if (Array.isArray(collection)) {
    return collection.find(item =>
      String(item?.id ?? item?.type ?? item?.name ?? "").toLowerCase().replace(/\s+/g, "-") === id
    ) ?? {};
  }
  return collection?.[id] ?? {};
}

function runGame() {
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let previousTime = null;
  let visualTime = 0;

  function changeScreen(next) {
    if (screen === next) return;
    screen = next;
    accumulator = 0;
    if (next === SCREEN_PLAY) {
      announce(`Wave ${number(world.state.wave, 1)}. Move with WASD, aim with the mouse, and click to fire.`);
    } else if (next === SCREEN_PAUSED) {
      announce("Paused. Press P, Escape, or Enter to resume.");
    } else if (next === SCREEN_OVER) {
      announce(`Game over. Score ${number(world.state.score).toLocaleString("en-US")}. Best ${best.toLocaleString("en-US")}. Press Enter or click to retry.`);
    }
  }

  function startGame() {
    world.reset(); // reset() already starts wave 1; do not start it twice.
    audio.uiClick();
    changeScreen(SCREEN_PLAY);
  }

  function endGame() {
    const score = Math.max(0, Math.floor(number(world.state.score)));
    const cleanRun = number(world.state.creditsUsed, 0) === 0;
    const newClear = Boolean(world.state.won) && score > bestClear;
    const newClean = cleanRun && score > bestClean;
    const newBest = score > best;
    if (newBest) {
      best = score;
      saveBest(best);
    }
    // Separate records: a clean run (no credits spent) and a completed
    // campaign (won) each keep their own best, so a continued run never
    // overwrites the no-continues record.
    if (newClean) {
      bestClean = score;
      saveBest(bestClean, BEST_CLEAN_KEY);
    }
    if (newClear) {
      bestClear = score;
      saveBest(bestClear, BEST_CLEAR_KEY);
    }
    // Name the record on the result screen: NEW BEST CLEAR! /
    // NEW NO-CONTINUE BEST! / NEW CONTINUED BEST!
    world.state.recordLabel = newClear ? "CLEAR" : newClean ? "CLEAN" : newBest ? "CONTINUED" : null;
    changeScreen(SCREEN_OVER);
  }

  function burst(x, y, count, color, speed = 150) {
    const particles = world.state.particles ??= [];
    for (let i = 0; i < count; i += 1) {
      const angle = i * Math.PI * 2 / count;
      const velocity = speed * (0.5 + i % 4 * 0.2);
      particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: 0.65,
        maxLife: 0.65,
        size: 2 + i % 3,
        color
      });
    }
  }

  function creditKill(entity, points) {
    const state = world.state;
    state.kills = number(state.kills) + 1;
    state.waveKills = number(state.waveKills) + 1;
    if (typeof world.addScore === "function") {
      world.addScore(points, number(entity.x), number(entity.y));
    } else {
      state.score = number(state.score) + points * Math.max(1, number(state.multiplier, 1));
    }
  }

  function useBomb() {
    const state = world.state;
    if (state.over || number(state.bombs) <= 0 || number(state.bombCd) > 0) return;
    if (typeof world.useBomb === "function") {
      world.useBomb(audio);
      return;
    }

    state.bombs = number(state.bombs) - 1;
    state.shake = Math.max(number(state.shake), 10);
    const bullets = state.bullets ?? [];
    for (let i = bullets.length - 1; i >= 0; i -= 1) {
      if (!bullets[i]?.friendly) bullets.splice(i, 1);
    }

    const enemies = state.enemies ?? [];
    for (let i = enemies.length - 1; i >= 0; i -= 1) {
      const enemy = enemies[i];
      if (!enemy) continue;
      enemy.hp = number(enemy.hp, number(enemy.maxHp, 1)) - 60;
      burst(number(enemy.x), number(enemy.y), 7, "#ffb020", 115);
      if (enemy.hp > 0) continue;
      enemies.splice(i, 1);
      creditKill(enemy, number(lookup(ENEMY_TYPES, enemy.type).score, 100));
      const ores = state.ores ??= [];
      ores.push({
        x: number(enemy.x), y: number(enemy.y),
        vx: 0, vy: 18, value: 1, t: 0
      });
    }

    if (state.boss) {
      const boss = state.boss;
      boss.hp = Math.max(0, number(boss.hp, number(boss.maxHp, 1)) - 60);
      burst(number(boss.x), number(boss.y), 18, "#ff8068", 180);
      if (boss.hp <= 0) {
        const id = String(boss.id ?? boss.name ?? "").toLowerCase().replace(/\s+/g, "-");
        creditKill(boss, number(lookup(BOSSES, id).score, 2500));
        state.boss = null;
      }
    }

    burst(number(state.player?.x, 640), number(state.player?.y, 520), 48, "#35f0ff", 420);
    audio.bomb();
  }

  function handleActions(actions) {
    if (hasAction(actions, ACTION_MUTE)) audio.setMuted(!audio.muted());
    // A pending forge choice eats play input: 1/2 pick a card, a real click
    // picks the card under the mouse (tracked at pointerdown, so a fast
    // click still counts after pointerup), X banks the choice for later.
    // Space/Enter never pick (Space is the bomb key and players mash it);
    // the game stays frozen until a pick or a defer.
    if (screen === SCREEN_PLAY && world.state.forgeChoice) {
      if (hasAction(actions, ACTION_PICK_1)) {
        if (typeof world.chooseForge === "function" && world.chooseForge(0, audio)) audio.uiClick();
        return;
      }
      if (hasAction(actions, ACTION_PICK_2)) {
        if (typeof world.chooseForge === "function" && world.chooseForge(1, audio)) audio.uiClick();
        return;
      }
      if (hasAction(actions, ACTION_CLICK)) {
        const clickX = number(input.mouse.clickX, input.mouse.x);
        const pick = clickX < 640 ? 0 : 1;
        if (typeof world.chooseForge === "function" && world.chooseForge(pick, audio)) audio.uiClick();
        return;
      }
      if (hasAction(actions, ACTION_DEFER)) {
        if (typeof world.deferForge === "function" && world.deferForge()) audio.uiClick();
        return;
      }
    }
    // Quick-pick: 1/2 while an offer is banked opens it and picks in one
    // press — no modal for a refresh you already decided on. (1/2 do
    // nothing else in combat, so a banked offer is the only thing they
    // can pick.)
    if (screen === SCREEN_PLAY && !world.state.forgeChoice && world.state.forgeDeferred &&
        (hasAction(actions, ACTION_PICK_1) || hasAction(actions, ACTION_PICK_2))) {
      const pick = hasAction(actions, ACTION_PICK_1) ? 0 : 1;
      if (typeof world.openDeferredForge === "function" && world.openDeferredForge() &&
          typeof world.chooseForge === "function" && world.chooseForge(pick, audio)) audio.uiClick();
      return;
    }
    // Reopen a banked forge choice with F (also reopens automatically at
    // the next wave transition).
    if (screen === SCREEN_PLAY && !world.state.forgeChoice && world.state.forgeDeferred &&
        hasAction(actions, ACTION_OPEN_FORGE)) {
      if (typeof world.openDeferredForge === "function" && world.openDeferredForge()) audio.uiClick();
      return;
    }
    if (hasAction(actions, ACTION_CONTINUE) && screen === SCREEN_OVER) {
      // Spend a credit to reforge the ship and keep the run going.
      if (typeof world.continueRun === "function" && world.continueRun(audio)) {
        audio.uiClick();
        changeScreen(SCREEN_PLAY);
        return;
      }
    }
    if (hasAction(actions, ACTION_PAUSE)) {
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        audio.uiClick();
        changeScreen(screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY);
        return;
      }
    }
    if (hasAction(actions, ACTION_CONFIRM)) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        return; // Space doubles as the bomb: never spend one on the press that starts the run.
      } else if (screen === SCREEN_PAUSED) {
        audio.uiClick();
        changeScreen(SCREEN_PLAY);
        return;
      }
    }
    if (screen === SCREEN_PLAY && hasAction(actions, ACTION_BOMB)) useBomb();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && screen === SCREEN_PLAY) changeScreen(SCREEN_PAUSED);
    previousTime = null;
  });

  function frame(timestamp) {
    const elapsed = previousTime === null
      ? 0
      : Math.min(MAX_FRAME, Math.max(0, (timestamp - previousTime) / 1000));
    previousTime = timestamp;
    visualTime += elapsed;
    const actions = input.takeActions();
    handleActions(actions);

    // A pending forge choice freezes combat: no stepping until the player
    // picks a core (the overlay still animates via renderTime).
    if (screen === SCREEN_PLAY && !world.state.forgeChoice) {
      accumulator += elapsed;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        accumulator -= STEP;
        const events = world.step(STEP, stepInput, audio);
        if (world.state.over || number(world.state.lives, 1) <= 0 ||
            (typeof events === "number" && (events & EVENT_OVER) !== 0)) {
          endGame();
        }
      }
    } else {
      accumulator = 0;
    }

    world.state.renderTime = visualTime;
    world.state.bestClean = bestClean;
    world.state.bestClear = bestClear;
    renderer.draw(world.state, screen, best, input.mouse);
    window.requestAnimationFrame(frame);
  }

  announce("NOVA ANVIL. Press Enter or click to start.");
  window.requestAnimationFrame(frame);
}

if (params.has("shot")) {
  window.__shotReady = false;
  const staged = stageShot(params.get("shot") || "start", world, best);
  best = staged.best;
  const shotMouse = {
    x: staged.screen === SCREEN_PLAY ? (params.get("shot") === "boss" ? 640 : 848) : 640,
    y: staged.screen === SCREEN_PLAY ? (params.get("shot") === "boss" ? 200 : 204) : 360,
    down: false
  };
  announce(staged.screen === SCREEN_OVER ? "Game over screenshot." : "NOVA ANVIL screenshot.");
  window.requestAnimationFrame(() => {
    renderer.draw(world.state, staged.screen, best, shotMouse);
    window.requestAnimationFrame(() => {
      renderer.draw(world.state, staged.screen, best, shotMouse);
      window.__shotReady = true;
    });
  });
} else {
  runGame();
}
