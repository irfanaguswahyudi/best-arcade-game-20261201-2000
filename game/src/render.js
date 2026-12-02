import {
  WIDTH,
  HEIGHT,
  ENEMY_TYPES,
  CORES,
  WAVES,
  FORGE,
  COMBO_WINDOW,
  EFFECT_CAPS
} from "./config.js";

export const SCREEN_TITLE = "title";
export const SCREEN_PLAY = "play";
export const SCREEN_PAUSED = "paused";
export const SCREEN_OVER = "over";

const TAU = Math.PI * 2;
const UI = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const MONO = 'ui-monospace, Consolas, "Liberation Mono", monospace';
const WHITE = "#eff8ff";
const DIM = "#9dafc9";
const CYAN = "#35f0ff";
const AMBER = "#ffb020";
const COLORS = {
  drone: "#ff5d73",
  darter: "#ff9f43",
  spinner: "#c56bff",
  bulwark: "#8d99ae",
  splitter: "#3ddc97",
  mite: "#3ddc97",
  sniper: "#ff3d81",
  miner: "#ffd166",
  wisp: "#7ef9e2"
};
const CORE_FALLBACKS = [
  { id: "rapid", name: "RAPID", color: CYAN, duration: 10 },
  { id: "spread", name: "SPREAD", color: "#ffcf6d", duration: 10 },
  { id: "shield", name: "SHIELD", color: "#7caaff", duration: 1 },
  { id: "magnet", name: "MAGNET", color: "#c78aff", duration: 8 },
  { id: "overdrive", name: "OVERDRIVE", color: "#ff657f", duration: 10 },
  { id: "nova", name: "NOVA", color: "#8affb3", duration: 10 }
];
const WAVE_NAMES = [
  "FIRST SPARK", "SCRAP RUN", "SLAG MAW", "CINDER TRAIL",
  "BROKEN ORBIT", "IRON TEMPEST", "RUST SWARM", "RUST CHOIR",
  "BLACK FURNACE", "SHATTER BELT", "LAST IGNITION", "ANVIL EATER"
];
const backgroundCache = new WeakMap();

function n(value, fallback = 0) {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function scoreText(value) {
  return Math.max(0, Math.floor(n(value))).toLocaleString("en-US");
}

function clockText(value) {
  const seconds = Math.max(0, Math.floor(n(value)));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function definition(collection, id) {
  if (Array.isArray(collection)) {
    return collection.find(item =>
      item && String(item.id ?? item.type ?? item.name ?? "").toLowerCase() === id
    ) ?? {};
  }
  return collection?.[id] ?? {};
}

function coreAmount(value) {
  if (value === true) return 1;
  if (value && typeof value === "object") {
    return n(value.remaining ?? value.time ?? value.timer ?? value.count ?? (value.active ? 1 : 0));
  }
  return n(value);
}

function roundedPath(ctx, x, y, width, height, radius = 8) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function panel(ctx, x, y, width, height, accent = "#294461") {
  roundedPath(ctx, x, y, width, height, 9);
  ctx.fillStyle = "rgba(5, 12, 27, 0.88)";
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, value, x, y, size = 16, color = WHITE, align = "left", weight = 600, maxWidth) {
  let fontSize = size;
  const content = String(value ?? "");
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.font = `${weight} ${fontSize}px ${UI}`;
  if (maxWidth) {
    while (fontSize > 11 && ctx.measureText(content).width > maxWidth) {
      fontSize -= 0.5;
      ctx.font = `${weight} ${fontSize}px ${UI}`;
    }
  }
  ctx.fillStyle = color;
  ctx.fillText(content, x, y);
}

function ellipsis(ctx, value, width) {
  const content = String(value ?? "");
  if (ctx.measureText(content).width <= width) return content;
  let result = content;
  while (result.length && ctx.measureText(`${result}…`).width > width) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
}

function wrappedLines(ctx, value, width, limit = 2) {
  const words = String(value ?? "").split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  const visible = lines.slice(0, limit);
  if (lines.length > limit) {
    visible[limit - 1] = `${visible[limit - 1]}…`;
  }
  return visible.map(item => ellipsis(ctx, item, width));
}

function meter(ctx, x, y, width, height, ratio, color, background = "#16253b") {
  roundedPath(ctx, x, y, width, height, height / 2);
  ctx.fillStyle = background;
  ctx.fill();
  const filled = width * clamp(n(ratio), 0, 1);
  if (filled > 0) {
    roundedPath(ctx, x, y, filled, height, Math.min(height / 2, filled / 2));
    ctx.fillStyle = color;
    ctx.fill();
  }
}

function polygon(ctx, sides, radius, rotation = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const angle = rotation + i * TAU / sides;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function makeBackground(canvas, seed = 0x51a7c3) {
  let randomState = (n(seed, 0x51a7c3) >>> 0) || 1;
  const random = () => {
    randomState ^= randomState << 13;
    randomState ^= randomState >>> 17;
    randomState ^= randomState << 5;
    return (randomState >>> 0) / 4294967296;
  };
  const surface = (canvas.ownerDocument ?? document).createElement("canvas");
  surface.width = WIDTH;
  surface.height = HEIGHT;
  const ctx = surface.getContext("2d");
  const base = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  base.addColorStop(0, "#090f20");
  base.addColorStop(0.5, "#11172f");
  base.addColorStop(1, "#070d1a");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const clouds = [
    [270, 250, 410, "rgba(37, 88, 137, 0.20)"],
    [940, 340, 450, "rgba(97, 40, 128, 0.19)"],
    [710, 580, 370, "rgba(23, 103, 116, 0.15)"],
    [1040, 130, 280, "rgba(127, 62, 59, 0.12)"]
  ];
  for (const [x, y, radius, color] of clouds) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, color);
    glow.addColorStop(1, "rgba(8, 14, 29, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  for (let edge = 0; edge < 2; edge += 1) {
    for (let i = 0; i < 24; i += 1) {
      const x = random() * WIDTH;
      const y = edge === 0 ? random() * 65 - 20 : HEIGHT - random() * 64 + 18;
      const radius = 10 + random() * 38;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(random() * TAU);
      ctx.beginPath();
      for (let vertex = 0; vertex < 7; vertex += 1) {
        const angle = vertex * TAU / 7;
        const distance = radius * (0.6 + random() * 0.4);
        const px = Math.cos(angle) * distance;
        const py = Math.sin(angle) * distance;
        if (vertex === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = "#111d30";
      ctx.strokeStyle = "rgba(95, 119, 149, 0.11)";
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  const layers = [72, 46, 26].map((count, layer) => ({
    speed: [3, 9, 20][layer],
    stars: Array.from({ length: count }, () => ({
      x: random() * WIDTH,
      y: random() * HEIGHT,
      radius: [0.7, 1, 1.5][layer] + random() * 0.5,
      alpha: 0.22 + random() * 0.54,
      phase: random() * TAU
    }))
  }));
  return { backdrop: surface, layers };
}

export function drawBackground(ctx, t = 0, seedStars) {
  let assets = seedStars?.backdrop ? seedStars : backgroundCache.get(ctx.canvas);
  if (!assets) {
    assets = makeBackground(ctx.canvas, typeof seedStars === "number" ? seedStars : undefined);
    backgroundCache.set(ctx.canvas, assets);
  }
  const time = n(t);
  ctx.drawImage(assets.backdrop, 0, 0);
  for (let layer = 0; layer < assets.layers.length; layer += 1) {
    const field = assets.layers[layer];
    ctx.fillStyle = layer === 2 ? "#d4f5ff" : "#9cbbdb";
    for (const star of field.stars) {
      const x = ((star.x + time * field.speed * 0.13) % WIDTH + WIDTH) % WIDTH;
      const y = ((star.y + time * field.speed) % HEIGHT + HEIGHT) % HEIGHT;
      ctx.globalAlpha = star.alpha * (0.8 + 0.2 * Math.sin(time * 0.7 + star.phase));
      ctx.beginPath();
      ctx.arc(x, y, star.radius, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawEnemy(ctx, enemy, time, silhouette = false) {
  const type = String(enemy.type ?? "drone").toLowerCase();
  const config = definition(ENEMY_TYPES, type);
  const radius = Math.max(3, n(enemy.r ?? enemy.radius, n(config.radius, 16)));
  const color = COLORS[type] ?? config.color ?? "#ff5d73";
  const velocityAngle = Math.atan2(n(enemy.vy), n(enemy.vx));
  let angle = n(enemy.angle, velocityAngle);
  if (type === "spinner") angle += time * 1.8 + n(enemy.phase);
  if (type === "miner") angle = Math.sin(time + n(enemy.phase)) * 0.12;

  ctx.save();
  ctx.translate(n(enemy.x), n(enemy.y));
  ctx.rotate(angle);
  if (type === "wisp") {
    ctx.globalAlpha *= 0.42 + 0.45 * (0.5 + 0.5 * Math.sin(time * 3 + n(enemy.phase)));
  }
  ctx.fillStyle = silhouette ? color : "#111a2d";
  ctx.strokeStyle = color;
  ctx.lineWidth = type === "bulwark" ? 3 : 2;

  switch (type) {
    case "darter":
      ctx.beginPath();
      ctx.moveTo(radius * 1.45, 0);
      ctx.lineTo(-radius, -radius * 0.5);
      ctx.lineTo(-radius * 0.5, 0);
      ctx.lineTo(-radius, radius * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case "spinner":
      for (let blade = 0; blade < 3; blade += 1) {
        ctx.save();
        ctx.rotate(blade * TAU / 3);
        ctx.beginPath();
        ctx.moveTo(-radius * 0.15, -radius * 0.2);
        ctx.lineTo(radius * 1.25, -radius * 0.4);
        ctx.lineTo(radius * 0.55, radius * 0.42);
        ctx.lineTo(0, radius * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    case "bulwark": {
      polygon(ctx, 6, radius, Math.PI / 6);
      ctx.fill();
      ctx.stroke();
      polygon(ctx, 6, radius * 0.67, Math.PI / 6);
      ctx.stroke();
      const ratio = clamp(n(enemy.hp, 1) / Math.max(1, n(enemy.maxHp, 1)), 0, 1);
      for (let pip = 0; pip < 5; pip += 1) {
        ctx.fillStyle = pip < Math.ceil(ratio * 5) ? color : "#283246";
        ctx.fillRect(-17 + pip * 7, -radius - 9, 5, 4);
      }
      break;
    }
    case "splitter":
      ctx.beginPath();
      for (let i = 0; i < 12; i += 1) {
        const a = i * TAU / 12;
        const r = radius * (1 + Math.sin(i * 2 + time * 3) * 0.13);
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case "mite":
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "#c2ffe0";
      ctx.beginPath();
      ctx.moveTo(-radius * 1.5, 0);
      ctx.lineTo(radius * 1.5, 0);
      ctx.moveTo(0, -radius * 1.5);
      ctx.lineTo(0, radius * 1.5);
      ctx.stroke();
      break;
    case "sniper":
      polygon(ctx, 4, radius * 1.2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-radius * 1.4, 0);
      ctx.lineTo(radius * 1.5, 0);
      ctx.stroke();
      break;
    case "miner":
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.strokeRect(-radius, -radius, radius * 2, radius * 2);
      ctx.beginPath();
      ctx.moveTo(-radius, -radius);
      ctx.lineTo(radius, radius);
      ctx.moveTo(radius, -radius);
      ctx.lineTo(-radius, radius);
      ctx.stroke();
      ctx.save();
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = AMBER;
      ctx.fillRect(-radius * 0.33, -radius * 0.33, radius * 0.66, radius * 0.66);
      ctx.restore();
      break;
    case "wisp":
      ctx.beginPath();
      ctx.arc(0, -radius * 0.1, radius, Math.PI, TAU);
      ctx.lineTo(radius, radius * 0.8);
      ctx.lineTo(radius * 0.45, radius * 0.45);
      ctx.lineTo(0, radius);
      ctx.lineTo(-radius * 0.45, radius * 0.45);
      ctx.lineTo(-radius, radius * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    default:
      ctx.beginPath();
      ctx.moveTo(radius * 1.3, 0);
      ctx.lineTo(-radius, -radius * 0.85);
      ctx.lineTo(-radius * 0.55, 0);
      ctx.lineTo(-radius, radius * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
  }

  if (type !== "mite" && type !== "miner") {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(radius * 0.08, 0, Math.max(2, radius * 0.22), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawBoss(ctx, boss, time) {
  const radius = Math.max(24, n(boss.r, 58));
  ctx.save();
  ctx.translate(n(boss.x, WIDTH / 2), n(boss.y, 180));

  ctx.save();
  ctx.rotate(time * 0.16);
  ctx.strokeStyle = "rgba(255, 118, 76, 0.35)";
  ctx.lineWidth = 2;
  polygon(ctx, 8, radius * 1.35, Math.PI / 8);
  ctx.stroke();
  ctx.restore();

  // Armor plates: six spokes that go dark as the boss's armor is chipped
  // away; when none are left the reactor core is exposed (2x damage).
  const armorFrac = boss.maxArmorHp > 0
    ? Math.max(0, Math.min(1, n(boss.armorHp, 0) / boss.maxArmorHp)) : 0;
  const intactPlates = Math.ceil(armorFrac * 6);
  for (let i = 0; i < 6; i += 1) {
    ctx.save();
    ctx.rotate(i * TAU / 6);
    const plateAlive = i < intactPlates;
    ctx.fillStyle = plateAlive ? "#392434" : "#171019";
    ctx.strokeStyle = plateAlive ? "#ff815b" : "#3a2a33";
    ctx.lineWidth = 2;
    ctx.fillRect(radius * 0.6, -12, radius * 0.6, 24);
    ctx.strokeRect(radius * 0.6, -12, radius * 0.6, 24);
    ctx.fillStyle = plateAlive
      ? (i % 2 === 0 ? "#ffbd69" : "#f64b71") : "#241a22";
    ctx.fillRect(radius * 0.97, -6, radius * 0.15, 12);
    ctx.restore();
  }

  ctx.fillStyle = "#231c30";
  ctx.strokeStyle = "#ff825c";
  ctx.lineWidth = 4;
  polygon(ctx, 6, radius, Math.PI / 6);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#8b4955";
  polygon(ctx, 6, radius * 0.76, Math.PI / 6);
  ctx.stroke();

  const reactor = ctx.createRadialGradient(0, 0, 1, 0, 0, radius * 0.52);
  reactor.addColorStop(0, "#fff0be");
  reactor.addColorStop(0.3, "#ffb454");
  reactor.addColorStop(0.7, "#f75465");
  reactor.addColorStop(1, "rgba(247, 84, 101, 0)");
  ctx.fillStyle = reactor;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.52, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = "#ffc782";
  ctx.lineWidth = 2;
  ctx.rotate(-time * 0.35);
  polygon(ctx, 3, radius * 0.4);
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(ctx, state, time, mouse) {
  const player = state.player;
  if (!player || player.alive === false) return;
  const x = n(player.x, WIDTH / 2);
  const y = n(player.y, HEIGHT * 0.72);
  const shielded = coreAmount(state.cores?.shield) > 0;
  const hasMouse = mouse && Number.isFinite(Number(mouse.x)) && Number.isFinite(Number(mouse.y));

  if (hasMouse) {
    const mx = clamp(n(mouse.x), 24, WIDTH - 24);
    const my = clamp(n(mouse.y), 90, HEIGHT - 68);
    const angle = Math.atan2(my - y, mx - x);
    ctx.save();
    ctx.strokeStyle = "rgba(53, 240, 255, 0.20)";
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 9]);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * 34, y + Math.sin(angle) * 34);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(123, 248, 255, 0.75)";
    ctx.beginPath();
    ctx.arc(mx, my, 10, 0, TAU);
    ctx.moveTo(mx - 16, my);
    ctx.lineTo(mx - 7, my);
    ctx.moveTo(mx + 7, my);
    ctx.lineTo(mx + 16, my);
    ctx.moveTo(mx, my - 16);
    ctx.lineTo(mx, my - 7);
    ctx.moveTo(mx, my + 7);
    ctx.lineTo(mx, my + 16);
    ctx.stroke();
    ctx.restore();
  }

  if (shielded) {
    ctx.save();
    ctx.strokeStyle = "rgba(88, 197, 255, 0.70)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, n(player.r, 18) + 19 + Math.sin(time * 4) * 2, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = "rgba(53, 240, 255, 0.25)";
    ctx.beginPath();
    ctx.arc(x, y, n(player.r, 18) + 24, time, time + Math.PI * 1.35);
    ctx.stroke();
    ctx.restore();
  }

  // Forge ring: the amber arc around the ship fills as ore is banked; a
  // full ring means the next core is ready to be forged.
  const forgeValue = n(state.forge ?? state.ore, 0);
  const forgeNeed = Math.max(1, n(state.forgeNeed, 24));
  const forgeFrac = Math.max(0, Math.min(1, forgeValue / forgeNeed));
  if (forgeFrac > 0) {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 176, 32, 0.28)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, n(player.r, 18) + 11, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = forgeFrac >= 1 ? "#ffd166" : "#ffb020";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, n(player.r, 18) + 11, -Math.PI / 2,
      -Math.PI / 2 + forgeFrac * TAU);
    ctx.stroke();
    ctx.restore();
  }

  if (n(player.invuln) > 0 && Math.floor(time * 10) % 2 === 0) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(n(player.angle, -Math.PI / 2));
  const scale = clamp(n(player.r, 18) / 18, 0.65, 1.4);
  ctx.scale(scale, scale);
  const flicker = 5 * Math.sin(time * 43) + 3 * Math.sin(time * 71);
  ctx.fillStyle = "rgba(53, 240, 255, 0.20)";
  ctx.beginPath();
  ctx.moveTo(-15, -9);
  ctx.lineTo(-43 - flicker, 0);
  ctx.lineTo(-15, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#a7fcff";
  ctx.beginPath();
  ctx.moveTo(-17, -4);
  ctx.lineTo(-30 - flicker * 0.5, 0);
  ctx.lineTo(-17, 4);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(5, -14);
  ctx.lineTo(-3, -14);
  ctx.lineTo(-9, -24);
  ctx.lineTo(-24, -24);
  ctx.lineTo(-18, -8);
  ctx.lineTo(-11, 0);
  ctx.lineTo(-18, 8);
  ctx.lineTo(-24, 24);
  ctx.lineTo(-9, 24);
  ctx.lineTo(-3, 14);
  ctx.lineTo(5, 14);
  ctx.closePath();
  ctx.fillStyle = "#123044";
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "#77aabd";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-5, -8);
  ctx.lineTo(-12, -18);
  ctx.moveTo(16, 0);
  ctx.lineTo(-5, 8);
  ctx.lineTo(-12, 18);
  ctx.stroke();

  ctx.shadowColor = CYAN;
  ctx.shadowBlur = 15;
  ctx.fillStyle = "#d9ffff";
  ctx.fillRect(-7, -5, 12, 10);
  ctx.shadowBlur = 0;
  ctx.fillStyle = AMBER;
  ctx.fillRect(-3, -3, 6, 6);

  // Cores visibly change the ship: spread adds side cannons, rapid heats the
  // nose glow, magnet shows a violet pull ring.
  const cores = state.cores ?? {};
  if (coreAmount(cores.spread) > 0) {
    ctx.fillStyle = "#123044";
    ctx.strokeStyle = "#ff9bdf";
    ctx.lineWidth = 1.5;
    ctx.fillRect(-16, -22, 10, 12);
    ctx.strokeRect(-16, -22, 10, 12);
    ctx.fillRect(-16, 10, 10, 12);
    ctx.strokeRect(-16, 10, 10, 12);
  }
  if (coreAmount(cores.rapid) > 0) {
    ctx.shadowColor = "#fff16b";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#fff16b";
    ctx.beginPath();
    ctx.arc(26, 0, 4, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  if (coreAmount(cores.magnet) > 0) {
    ctx.strokeStyle = "rgba(185, 162, 255, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 30 + Math.sin(time * 3) * 2, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWorld(ctx, state, time, mouse) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 76, WIDTH, 580);
  ctx.clip();
  const shake = clamp(n(state.shake), 0, 14);
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }

  for (const ore of state.ores ?? []) {
    if (!ore) continue;
    const pulse = 0.8 + Math.sin(time * 5 + n(ore.t) + n(ore.x) * 0.02) * 0.2;
    const size = (4 + Math.min(3, n(ore.value, 1))) * pulse;
    ctx.save();
    ctx.translate(n(ore.x), n(ore.y));
    ctx.rotate(Math.PI / 4 + Math.sin(time + n(ore.t)) * 0.18);
    ctx.fillStyle = "rgba(255, 176, 32, 0.12)";
    ctx.fillRect(-size * 1.7, -size * 1.7, size * 3.4, size * 3.4);
    ctx.fillStyle = AMBER;
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.strokeStyle = "#ffe3a3";
    ctx.lineWidth = 1;
    ctx.strokeRect(-size / 2, -size / 2, size, size);
    ctx.restore();
  }

  for (const enemy of state.enemies ?? []) {
    if (!enemy || n(enemy.hp, 1) <= 0) continue;
    if (enemy.type === "sniper" && n(enemy.telegraph) > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 61, 129, 0.52)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(n(enemy.x), n(enemy.y));
      ctx.lineTo(n(state.player?.x, 640), n(state.player?.y, 520));
      ctx.stroke();
      ctx.restore();
    }
    drawEnemy(ctx, enemy, time);
  }

  if (state.boss && n(state.boss.hp, 1) > 0) drawBoss(ctx, state.boss, time);

  ctx.save();
  for (const bullet of state.bullets ?? []) {
    if (!bullet) continue;
    const x = n(bullet.x);
    const y = n(bullet.y);
    const radius = Math.max(1, n(bullet.r, bullet.friendly ? 3 : 5));
    if (bullet.friendly) {
      const vx = n(bullet.vx);
      const vy = n(bullet.vy, -1);
      const speed = Math.hypot(vx, vy) || 1;
      ctx.strokeStyle = "rgba(255, 230, 109, 0.65)";
      ctx.lineWidth = radius * 1.3;
      ctx.beginPath();
      ctx.moveTo(x - vx / speed * 18, y - vy / speed * 18);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = "#fff4b0";
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fill();
    } else {
      ctx.shadowBlur = 9;
      ctx.shadowColor = "#ff438c";
      ctx.fillStyle = "#ff4c9c";
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffd6ed";
      ctx.beginPath();
      ctx.arc(x - radius * 0.2, y - radius * 0.2, radius * 0.35, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();

  drawPlayer(ctx, state, time, mouse);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const particle of state.particles ?? []) {
    if (!particle) continue;
    const life = n(particle.life, 1);
    if (life <= 0) continue;
    ctx.globalAlpha = clamp(life / Math.max(0.01, n(particle.maxLife, 1)), 0, 1);
    ctx.fillStyle = particle.color ?? CYAN;
    ctx.beginPath();
    ctx.arc(n(particle.x), n(particle.y), Math.max(0.5, n(particle.size, 2)), 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  for (const floater of state.floaters ?? []) {
    if (!floater || n(floater.life, 1) <= 0) continue;
    ctx.save();
    ctx.globalAlpha = clamp(n(floater.life, 1) * 1.7, 0, 1);
    text(
      ctx, floater.text ?? "", n(floater.x), n(floater.y),
      clamp(n(floater.size, 18), 12, 34), floater.color ?? WHITE, "center", 800
    );
    ctx.restore();
  }
  ctx.restore();
}

function waveNumber(state) {
  return Math.max(1, Math.floor(n(state.wave, n(state.waveIndex) + 1)));
}

function drawTopBar(ctx, state, best) {
  ctx.fillStyle = "rgba(4, 10, 23, 0.94)";
  ctx.fillRect(0, 0, WIDTH, 76);
  ctx.fillStyle = "#25435a";
  ctx.fillRect(24, 75, WIDTH - 48, 1);

  const wave = waveNumber(state);
  const totalWaves = Array.isArray(WAVES) ? WAVES.length : 12;
  text(ctx, `WAVE ${String(wave).padStart(2, "0")} / ${totalWaves}`, 28, 48, 28, WHITE, "left", 800);
  const target = Math.max(1, n(state.waveTarget, 1));
  const kills = Math.max(0, n(state.waveKills));
  meter(ctx, 29, 59, 193, 6, kills / target, CYAN);
  text(ctx, `${Math.floor(kills)} / ${Math.floor(target)}`, 237, 66, 13, DIM);

  text(ctx, "SCORE", 480, 46, 12, DIM, "right", 800);
  text(ctx, scoreText(state.score), 650, 53, 40, WHITE, "center", 900, 300);
  text(ctx, `BEST ${scoreText(best)}`, 650, 70, 12, "#a7bfd8", "center", 700);

  const lives = clamp(Math.floor(n(state.lives, 3)), 0, 3);
  for (let i = 0; i < 3; i += 1) {
    text(ctx, "♥", 1003 + i * 30, 48, 27, i < lives ? "#ff6688" : "#334158", "center");
  }
  text(ctx, `CREDITS ${Math.max(0, Math.floor(n(state.credits, 3)))}`, 1250, 43, 16, WHITE, "right", 800);
  text(ctx, `TIME ${clockText(state.time ?? state.elapsed)}`, 1250, 66, 16, DIM, "right", 700);
}

function drawObjectives(ctx, state) {
  panel(ctx, 16, 84, 214, 342);
  text(ctx, "OBJECTIVES", 30, 112, 18, WHITE, "left", 800);
  ctx.fillStyle = "#24364c";
  ctx.fillRect(30, 123, 186, 1);
  const objectives = Array.isArray(state.objectives) ? state.objectives.slice(0, 3) : [];

  if (!objectives.length) {
    text(ctx, "Awaiting orders", 30, 154, 15, DIM);
  }

  objectives.forEach((objective, index) => {
    const y = 147 + index * 57;
    const target = Math.max(0, n(objective?.target));
    const have = Math.max(0, n(objective?.have));
    const done = Boolean(objective?.done);
    const failed = Boolean(objective?.failed);
    const mark = done ? "✓" : failed ? "✗" : "○";
    const markColor = done ? "#6ff0ae" : failed ? "#ff7d6b" : "#8aa8c4";
    text(ctx, mark, 30, y, 20, markColor);
    ctx.font = `700 14px ${UI}`;
    const lines = wrappedLines(ctx, objective?.label ?? "OBJECTIVE", 155, 2);
    lines.forEach((line, lineIndex) => {
      text(ctx, line, 55, y - 2 + lineIndex * 16, 14, done ? "#aff3cc" : failed ? "#ff9d8a" : WHITE);
    });
    text(ctx, failed ? "FAILED" : `${Math.floor(have)} / ${Math.floor(target)}`, 55, y + 33, 13, done ? "#6ff0ae" : failed ? "#ff7d6b" : DIM);
    meter(ctx, 130, y + 25, 79, 4, target > 0 ? have / target : Number(done), done ? "#6ff0ae" : failed ? "#ff7d6b" : CYAN);
  });

  text(ctx, "FEATS", 30, 324, 17, "#c1d3e8", "left", 800);
  const feats = Array.isArray(state.feats) ? state.feats.slice(-2) : [];
  if (!feats.length) {
    text(ctx, "— no feats yet —", 30, 350, 14, "#71859f", "left", 500, 185);
  } else {
    feats.forEach((feat, index) => {
      text(ctx, `◆ ${String(feat)}`, 30, 350 + index * 23, 14, index === feats.length - 1 ? AMBER : "#b9d4e9", "left", 700, 185);
    });
  }
}

function drawCores(ctx, state) {
  panel(ctx, 1050, 84, 214, 350);
  text(ctx, "POWER CORES", 1064, 112, 18, WHITE, "left", 800);
  const cores = state.cores ?? {};

  CORE_FALLBACKS.forEach((fallback, index) => {
    const configured = definition(CORES, fallback.id);
    const color = configured.color ?? fallback.color;
    const name = String(configured.name ?? fallback.name).toUpperCase().replace(/ CORE$/, "");
    const x = 1064 + index % 2 * 97;
    const y = 124 + Math.floor(index / 2) * 53;
    const amount = coreAmount(cores[fallback.id]);
    const active = amount > 0;
    const level = Math.max(0, Math.floor(n(state.coreLevels?.[fallback.id], 0)));
    const levelTag = level >= 2 ? ` Lv${level}` : "";
    const spurned = Array.isArray(state.spurned) && state.spurned.includes(fallback.id);
    roundedPath(ctx, x, y, 89, 45, 5);
    ctx.fillStyle = active ? "rgba(38, 60, 80, 0.68)" : "#0d192b";
    ctx.fill();
    // A spurned core is lost for the run; an owned-but-expired core still
    // fights at its permanent baseline, so its chip stays dimly lit.
    ctx.strokeStyle = active ? color : level > 0 ? "#4a5a70" : spurned ? "#5a2e2e" : "#26364b";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = active ? color : "#46566e";
    ctx.fillRect(x + 7, y + 9, 7, 7);
    text(ctx, name, x + 19, y + 16, 11, active ? WHITE : "#94a7bf", "left", 800, 68);

    let status = "OFFLINE";
    if (spurned) status = "LOST";
    else if (fallback.id === "shield") status = active ? `ACTIVE${levelTag}` : level > 0 ? `Lv${level} BASE` : "READY";
    else if (active) status = `${amount.toFixed(1)}s${levelTag}`;
    else if (level > 0) status = `Lv${level} BASE`;
    text(ctx, status, x + 7, y + 32, 12, spurned ? "#ff7d6b" : active ? color : "#70859f", "left", 700);
    meter(ctx, x + 7, y + 38, 75, 3, active ? amount / fallback.duration : 0, color);
  });

  const multiplier = Math.max(1, Math.floor(n(state.multiplier, 1)));
  text(ctx, `COMBO x${multiplier}`, 1064, 311, 27, multiplier > 1 ? AMBER : WHITE, "left", 900, 185);
  meter(ctx, 1064, 326, 185, 7, n(state.comboTimer) / Math.max(0.1, n(COMBO_WINDOW, 2.5)), AMBER);
  text(ctx, `${Math.max(0, Math.floor(n(state.combo)))} CHAIN`, 1064, 352, 14, DIM);
  // Next threshold: how many more chained kills raise the multiplier.
  if (multiplier >= 8) {
    text(ctx, "MAX x8 — HOLD THE CHAIN", 1064, 364, 11, AMBER, "left", 700);
  } else if (n(state.combo, 0) > 0) {
    const need = Math.max(1, multiplier * 3 - Math.floor(n(state.combo, 0)));
    text(ctx, `NEXT x${multiplier + 1} — ${need} MORE KILL${need === 1 ? "" : "S"}`, 1064, 364, 11, "#c5d6e6", "left", 700);
  }
  // Effective scoring multiplier: combo and overdrive multiply.
  if (coreAmount(cores.overdrive) > 0) {
    const overdriveFactor = (state.coreLevels?.overdrive ?? 0) >= 2 ? 3 : 2;
    text(ctx, `SCORE ×${multiplier * overdriveFactor} · COMBO × OVERDRIVE`, 1064, 378, 11, "#ff9664", "left", 800);
  }

  text(ctx, "NOVA BOMBS", 1064, 390, 16, "#c4d9ec", "left", 800);
  const bombs = clamp(Math.floor(n(state.bombs)), 0, 3);
  for (let i = 0; i < 3; i += 1) {
    text(ctx, i < bombs ? "●" : "○", 1077 + i * 39, 421, 27, i < bombs ? AMBER : "#52627b", "center");
  }
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = "rgba(4, 10, 23, 0.95)";
  ctx.fillRect(0, 656, WIDTH, 64);
  ctx.fillStyle = "#294358";
  ctx.fillRect(24, 656, WIDTH - 48, 1);

  // The meter shows progress toward the NEXT forge (state.forge, 0-23),
  // not the run's cumulative ore total — the old code read state.ore, so
  // the bar pinned full after the first forge and the count kept climbing
  // (42/24) while the next forge was still 18 ore away.
  const forgeValue = n(state.forge);
  const forgeNeed = Math.max(1, n(state.forgeNeed, n(FORGE?.oreNeeded, 24)));
  text(ctx, "FORGE", 28, 681, 16, AMBER, "left", 900);
  meter(ctx, 97, 670, 139, 11, forgeValue / forgeNeed, AMBER);
  text(ctx, `${Math.floor(forgeValue)}/${Math.floor(forgeNeed)}`, 326, 681, 17, "#ffe0a0", "right", 800);
  // Forging is a choice the player opens when ready: a full meter banks
  // the offer (PRESS F), it never freezes combat on its own.
  if (Array.isArray(state.forgeChoice) && state.forgeChoice.length) {
    text(ctx, "FORGE READY — CHOOSE A CORE", 28, 696, 12, AMBER, "left", 800, 298);
  } else if (Array.isArray(state.forgeDeferred) && state.forgeDeferred.length) {
    text(ctx, "FORGE BANKED — F FOR DETAILS · 1/2 TO PICK", 28, 696, 12, AMBER, "left", 800, 298);
    // The banked offers are named here, with their permanent values, so
    // a quick-pick (1/2) is an informed pick, not a blind one: the player
    // sees both cards' lasting stakes without opening the modal. (The
    // full burst + baseline detail is on the cards themselves, via F.)
    const banked = state.forgeDeferred.slice(0, 2).map((core, i) => {
      const level = Math.max(0, Math.floor(n(state.coreLevels?.[core?.id], 0)));
      const fullShield = core?.id === "shield" && (Number(state.cores?.shield) || 0) >= 2;
      const fullNova = core?.id === "nova" && Math.floor(n(state.bombs, 0)) >= 3;
      // A pick that only refreshes a capped burst says so: the permanent
      // label would overstate what the pick changes late in a run, when
      // every offered core is already at its cap. (The full burst +
      // baseline detail is on the cards themselves, via F.)
      const atCap = level >= (EFFECT_CAPS[core?.id] ?? 99);
      const isTimed = typeof core?.duration === "number";
      const value = fullShield || fullNova ? "SALVAGES +500"
        : atCap && isTimed ? `REFRESH ${core.duration}s`
        : coreBaseLabel(core, level + 1);
      const name = String(core?.name ?? "CORE").toUpperCase().replace(/ CORE$/, "");
      return `${i + 1} ${name} ${value}`;
    }).join(" · ");
    text(ctx, banked, 28, 712, 11, "#c5d6e6", "left", 700, 298);
  } else {
    text(ctx, "NEXT FORGE: PICK 1 OF 2", 28, 696, 12, DIM, "left", 700, 298);
  }

  const entries = Array.isArray(state.log) ? state.log.slice(-3) : [];
  ctx.save();
  ctx.font = `600 13px ${MONO}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  entries.forEach((entry, index) => {
    const value = typeof entry === "string" ? entry : entry?.text ?? entry?.message ?? "";
    // Oldest entries fade hardest so the freshest line wins attention.
    ctx.fillStyle = index === entries.length - 1 ? "#c5e8f2" : index === 0 ? "#54687d" : "#829bb7";
    ctx.fillText(ellipsis(ctx, value, 445), 359, 668 + index * 14);
  });
  ctx.restore();

  text(ctx, "WASD MOVE · MOUSE AIM", 1041, 677, 13, "#bed5e8", "center", 700);
  text(ctx, "CLICK FIRE · SPACE NOVA · P PAUSE", 1041, 696, 12, DIM, "center", 600, 410);
}

function drawBossHud(ctx, boss) {
  if (!boss) return;
  const hp = Math.max(0, n(boss.hp));
  const maximum = Math.max(1, n(boss.maxHp, hp || 1));
  text(ctx, String(boss.name ?? "FORGE BOSS").toUpperCase(), 640, 101, 20, "#ffb685", "center", 900, 580);
  meter(ctx, 409, 112, 462, 13, hp / maximum, "#ff6558", "#351d2e");
  text(ctx, `${Math.ceil(hp)} / ${Math.ceil(maximum)}`, 640, 143, 13, "#ffcfaf", "center", 800);
  // Armor bar: the plates must break before the core takes full damage.
  if (n(boss.maxArmorHp, 0) > 0 && n(boss.armorHp, 0) > 0) {
    text(ctx, "ARMOR", 409, 162, 11, "#ffb020", "left", 800);
    meter(ctx, 466, 153, 405, 8, n(boss.armorHp) / n(boss.maxArmorHp, 1), "#ffb020", "#33241a");
  } else if (boss.armorBroken) {
    text(ctx, "ARMOR BREAK — CORE EXPOSED · 2x DAMAGE", 640, 162, 12, "#ffb020", "center", 800);
  }
}

function drawWaveBanner(ctx, state, time) {
  const mode = state.waveState;
  const intro = mode === "intro";
  const clear = ["clear", "cleared", "waveClear", "wave-clear", "intermission"].includes(mode) ||
    (n(state.waveClearT) > 0 && mode !== "intro" && mode !== "fight");
  if (!intro && !clear) return;
  ctx.save();
  ctx.globalAlpha = 0.88 + Math.sin(time * 5) * 0.08;
  panel(ctx, 270, 291, 740, 100, clear ? "#9a7339" : "#2f8392");
  const wave = waveNumber(state);
  const waveDefinition = Array.isArray(WAVES) ? WAVES[wave - 1] : undefined;
  const name = state.waveName ?? waveDefinition?.name ?? WAVE_NAMES[(wave - 1) % WAVE_NAMES.length];
  if (intro) {
    text(ctx, `WAVE ${wave} — ${String(name).toUpperCase()}`, 640, 337, 31, CYAN, "center", 900, 698);
    text(ctx, "IGNITION READY · HOLD THE BELT", 640, 368, 16, "#c7e9f0", "center", 700);
  } else {
    text(ctx, "WAVE CLEAR!", 640, 335, 37, AMBER, "center", 900);
    const bonus = n(state.waveBonus ?? state.clearBonus ?? state.bonus, wave * 250);
    text(ctx, `+${scoreText(bonus)} BONUS · FORGE SIGNAL STABLE`, 640, 368, 17, "#ffe1a3", "center", 800);
  }
  ctx.restore();
}

function keycap(ctx, key, action, x, y) {
  roundedPath(ctx, x, y - 24, 112, 33, 5);
  ctx.fillStyle = "#15283c";
  ctx.fill();
  ctx.strokeStyle = "#42627c";
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, key, x + 56, y - 1, 16, "#d8f8ff", "center", 800);
  text(ctx, action, x + 129, y, 17, "#b5ccdf", "left", 700);
}

function drawTitle(ctx, state, time, best) {
  const decorations = [
    ["spinner", 136, 171, 29], ["drone", 1126, 171, 30],
    ["bulwark", 178, 421, 32], ["darter", 1082, 465, 27],
    ["miner", 140, 596, 23], ["wisp", 1138, 608, 28],
    ["splitter", 365, 88, 19], ["sniper", 926, 93, 22]
  ];
  ctx.save();
  ctx.globalAlpha = 0.24;
  for (let i = 0; i < decorations.length; i += 1) {
    const [type, x, y, r] = decorations[i];
    drawEnemy(ctx, {
      type,
      x: x + Math.sin(time * 0.14 + i) * 29,
      y: y + Math.sin(time * 0.24 + i * 1.7) * 23,
      r,
      angle: time * 0.08 + i,
      phase: i
    }, time, true);
  }
  ctx.restore();

  const shade = ctx.createRadialGradient(640, 330, 80, 640, 330, 530);
  shade.addColorStop(0, "rgba(5, 11, 24, 0.82)");
  shade.addColorStop(1, "rgba(5, 11, 24, 0)");
  ctx.fillStyle = shade;
  ctx.fillRect(150, 70, 980, 585);
  text(ctx, "BELT SIGNAL / ONLINE", 30, 43, 12, "#7eacc2", "left", 800);
  text(ctx, "ORIGINAL ARCADE SURVIVAL", 1250, 43, 12, "#7eacc2", "right", 800);

  ctx.save();
  const logo = ctx.createLinearGradient(365, 0, 920, 0);
  logo.addColorStop(0, CYAN);
  logo.addColorStop(0.48, "#e8ffff");
  logo.addColorStop(1, AMBER);
  ctx.font = `900 64px ${UI}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = logo;
  ctx.shadowColor = "rgba(53, 240, 255, 0.45)";
  ctx.shadowBlur = 22;
  ctx.fillText("NOVA ANVIL", 640, 176);
  ctx.restore();

  text(ctx, "FORGE CORES IN THE BELT", 640, 217, 23, "#bddde9", "center", 700);
  ctx.fillStyle = "rgba(53, 240, 255, 0.4)";
  ctx.fillRect(492, 234, 296, 2);

  panel(ctx, 145, 255, 990, 49, "#304a63");
  text(
    ctx,
    "12 WAVES · 8 RAIDERS · 3 FORGE-BOSSES · 6 CORE TYPES · x8 COMBO",
    640, 286, 17, "#d5e7f2", "center", 700, 952
  );

  keycap(ctx, "W A S D", "MOVE", 298, 356);
  keycap(ctx, "MOUSE", "AIM", 298, 405);
  keycap(ctx, "CLICK", "FIRE", 298, 454);
  keycap(ctx, "SPACE", "NOVA BOMB", 686, 356);
  keycap(ctx, "P / ESC", "PAUSE", 686, 405);
  keycap(ctx, "M", "MUTE", 686, 454);

  const cleanBest = n(state.bestClean, 0);
  const continuedBest = n(best, 0);
  if (cleanBest > 0 && continuedBest > cleanBest) {
    text(
      ctx, `BEST — NO CONTINUES ${scoreText(cleanBest)} · CONTINUED ${scoreText(continuedBest)}`,
      640, 533, 18, AMBER, "center", 800
    );
  } else {
    text(
      ctx, n(best) > 0 ? `BEST SCORE ${scoreText(best)}` : "NO RUNS YET",
      640, 533, 22, AMBER, "center", 800
    );
  }
  if (n(state.bestClear, 0) > 0) {
    text(
      ctx, `BELT CLEARED · 12/12 · BEST CLEAR ${scoreText(state.bestClear)}`,
      640, 560, 15, "#6ff0ae", "center", 800
    );
  }
  ctx.save();
  ctx.globalAlpha = 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(time * 3.2));
  text(ctx, "PRESS ENTER OR CLICK TO START", 640, 599, 27, WHITE, "center", 900);
  ctx.restore();
  text(ctx, "COLLECT ORE · FORGE CORES — YOUR CHOICE · KEEP THE CHAIN ALIVE", 640, 674, 15, "#87a7c0", "center", 700);
}

function coreOfferText(core, level, state) {
  // What this pick actually buys: the timed burst at the NEW level.
  // The permanent baseline (kept even when the timer lapses) is shown on
  // the level line below.
  const id = core?.id ?? "";
  if (id === "shield" && (Number(state?.cores?.shield) || 0) >= 2) return "FULL — SALVAGES +500";
  if (id === "nova" && Math.floor(n(state?.bombs, 0)) >= 3) return "FULL — SALVAGES +500";
  // At the effect cap the pick refreshes the burst — the card says so
  // instead of implying a stronger tier that does not exist.
  if (id === "rapid") return level <= 0 ? "BURST INTERVAL ×0.55 · 12s" : level === 1 ? "BURST INTERVAL ×0.48 · 12s" : level === 2 ? "BURST INTERVAL ×0.40 · 12s" : "BURST INTERVAL ×0.40 · 12s — MAXED, REFRESHES BURST";
  if (id === "spread") return level <= 0 ? "BURST 3-WAY · 12s" : level === 1 ? "BURST 5-WAY · 12s" : "BURST 5-WAY · 12s — MAXED, REFRESHES BURST";
  if (id === "shield") return level <= 0 ? "ABSORBS 1 HIT" : "CHARGES 1 → 2";
  if (id === "magnet") return level <= 0 ? "BURST RADIUS 400 · 12s" : level === 1 ? "BURST RADIUS 520 · 12s" : "BURST RADIUS 520 · 12s — MAXED, REFRESHES BURST";
  if (id === "overdrive") return level <= 0 ? "BURST SCORE ×2 · 10s" : level === 1 ? "BURST SCORE ×3 · 10s" : "BURST SCORE ×3 · 10s — MAXED, REFRESHES BURST";
  if (id === "nova") return "+1 BOMB";
  return String(core?.detail ?? "");
}

function coreBaseTag(core, level) {
  // Short tag for the permanent baseline an owned core keeps.
  const id = core?.id ?? "";
  if (id === "rapid") return level >= 3 ? "×0.85" : level === 2 ? "×0.88" : "×0.92";
  if (id === "spread") return level >= 2 ? "3-WAY" : "2-WAY";
  if (id === "shield") return "1/WAVE";
  if (id === "magnet") return level >= 2 ? "PULL 220" : "PULL 150";
  if (id === "overdrive") return level >= 2 ? "×1.5" : "×1.25";
  if (id === "nova") return "1/WAVE";
  return "";
}

function coreBaseLabel(core, level) {
  // The permanent baseline as a readable phrase at `level` (level >= 1):
  // what the core keeps forever, even after its burst timer lapses. The
  // forge card prints this next to the burst, so the lasting stake of
  // the choice is quantified, not just "BASE KEEPS".
  const id = core?.id ?? "";
  if (id === "rapid") return "INTERVAL " + coreBaseTag(core, level);
  if (id === "spread") return coreBaseTag(core, level);
  if (id === "shield") return "+1 CHARGE/WAVE";
  if (id === "magnet") return coreBaseTag(core, level) + "px";
  if (id === "overdrive") return "SCORE " + coreBaseTag(core, level);
  if (id === "nova") return "+1 BOMB/WAVE";
  return "";
}

function drawForgeChoice(ctx, state, time, mouse) {
  const choice = Array.isArray(state.forgeChoice) ? state.forgeChoice.slice(0, 2) : [];
  if (!choice.length) return;
  ctx.fillStyle = "rgba(3, 8, 18, 0.72)";
  ctx.fillRect(0, 76, WIDTH, 580);
  const pulse = 0.75 + 0.25 * Math.sin(time * 4);
  ctx.globalAlpha = pulse;
  // The header states the actual consequence: a new core passed over is
  // lost this run; an upgrade between owned cores loses nothing.
  const levels = choice.map(c => Math.max(0, Math.floor(n(state.coreLevels?.[c?.id], 0))));
  const anyNew = levels.some(level => level <= 0);
  const allNew = levels.every(level => level <= 0);
  const header = allNew ? "CHOOSE A CORE — THE OTHER IS LOST THIS RUN"
    : anyNew ? "CHOOSE — A NEW CORE IS AT STAKE"
    : "CHOOSE AN UPGRADE";
  const sub = allNew ? "PICK ONE — THE OTHER IS LOST"
    : anyNew ? "PASSING A NEW CORE LOSES IT THIS RUN"
    : "BOTH STAY YOURS — PICK THE BOOST";
  text(ctx, header, 640, 150, 30, AMBER, "center", 900);
  ctx.globalAlpha = 1;
  text(ctx, sub, 640, 178, 14, "#c5d6e6", "center", 700);
  choice.forEach((core, index) => {
    const x = 280 + index * 380;
    const y = 200;
    const w = 340;
    const h = 250;
    const color = core?.color ?? "#ffb020";
    const hovered = mouse && mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
    panel(ctx, x, y, w, h, hovered ? color : "#304a63");
    if (hovered) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.restore();
    }
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, 5);
    // Key badge: 1 or 2.
    ctx.fillStyle = "#15283c";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    roundedPath(ctx, x + 16, y + 18, 30, 30, 6);
    ctx.fill();
    ctx.stroke();
    text(ctx, String(index + 1), x + 31, y + 40, 17, WHITE, "center", 800);
    const name = String(core?.name ?? "CORE").toUpperCase().replace(/ CORE$/, "");
    text(ctx, name, x + 56, y + 42, 21, WHITE, "left", 900, w - 72);
    text(ctx, String(core?.blurb ?? "").toUpperCase(), x + 20, y + 92, 17, color, "left", 800, w - 40);
    text(ctx, coreOfferText(core, Math.max(0, Math.floor(n(state.coreLevels?.[core?.id], 0))), state), x + 20, y + 118, 13, "#c5d6e6", "left", 700, w - 40);
    const level = Math.max(0, Math.floor(n(state.coreLevels?.[core?.id], 0)));
    const active = coreAmount(state.cores?.[core?.id]) > 0;
    const maxed = level >= (EFFECT_CAPS[core?.id] ?? 99);
    if (level > 0) {
      // Upgrades show the permanent baseline as current → offered, so
      // the lasting stake of the pick is visible next to the burst.
      const baseNow = coreBaseLabel(core, level);
      const baseNext = coreBaseLabel(core, level + 1);
      const basePart = baseNow === baseNext ? `BASE ${baseNow}` : `BASE ${baseNow} → ${baseNext}`;
      const status = maxed
        ? (active ? `OWNED Lv${level} MAX — REFRESHES BURST` : `OWNED Lv${level} MAX · BASE ${coreBaseTag(core, level)} — REFRESHES BURST`)
        : (active
          ? `OWNED Lv${level} — FORGE AGAIN FOR Lv${level + 1}`
          : `OWNED Lv${level} · ${basePart} — BURST + Lv${level + 1}`);
      text(ctx, status, x + 20, y + 152, 14, "#ffe0a0", "left", 800, w - 40);
    } else {
      // A new core's lasting stake, quantified: the burst is on the line
      // above, the permanent baseline is on this one.
      text(ctx, `NEW CORE — ALWAYS ${coreBaseLabel(core, 1)} · BASE KEEPS`, x + 20, y + 152, 14, "#6ff0ae", "left", 800, w - 40);
    }
    text(ctx, "OWNED CORES KEEP A PERMANENT BASE", x + 20, y + 186, 12, DIM, "left", 700, w - 40);
    text(ctx, index === 0 ? "CLICK OR PRESS 1" : "CLICK OR PRESS 2", x + 20, y + 222, 13, "#8aa8c4", "left", 800);
  });
  text(ctx, "COMBAT IS FROZEN WHILE YOU CHOOSE", 640, 490, 14, DIM, "center", 700);
  text(ctx, "OR PRESS X TO DEFER — REOPEN WITH F AT ANY TIME", 640, 514, 13, DIM, "center", 700);
}

function drawPaused(ctx) {
  ctx.fillStyle = "rgba(2, 6, 16, 0.76)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  panel(ctx, 332, 246, 616, 224, "#3d7088");
  text(ctx, "PAUSED", 640, 337, 54, CYAN, "center", 900);
  text(ctx, "PRESS P, ESC OR ENTER TO RESUME", 640, 387, 21, WHITE, "center", 700);
  text(ctx, "M TO TOGGLE AUDIO", 640, 427, 15, DIM, "center", 600);
}

function drawGameOver(ctx, state, best) {
  ctx.fillStyle = "rgba(3, 7, 18, 0.84)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  panel(ctx, 282, 87, 716, 545, "#714652");
  const won = Boolean(state.won);
  text(ctx, won ? "BELT FORGED — YOU WIN!" : "GAME OVER", 640, 164, won ? 44 : 60, won ? "#ffd166" : "#ff8068", "center", 900);
  text(ctx, won ? "ALL 12 WAVES CLEARED" : "FINAL SCORE", 640, 203, 16, "#c4d7e9", "center", 800);
  text(ctx, scoreText(state.score), 640, 273, 64, WHITE, "center", 900, 635);

  const newBest = n(state.score) > 0 && n(state.score) >= n(best);
  // Name the record that was actually set, so the badge never hides which
  // leaderboard it belongs to.
  const recordText = state.recordLabel === "CLEAR" ? "NEW BEST CLEAR!"
    : state.recordLabel === "CLEAN" ? "NEW NO-CONTINUE BEST!"
    : state.recordLabel === "CONTINUED" ? "NEW CONTINUED BEST!"
    : null;
  const badgeText = recordText ?? (newBest ? "NEW BEST!" : null);
  if (badgeText) {
    const badgeW = badgeText.length > 12 ? 250 : 176;
    roundedPath(ctx, 640 - badgeW / 2, 289, badgeW, 29, 5);
    ctx.fillStyle = "rgba(255, 176, 32, 0.16)";
    ctx.fill();
    text(ctx, badgeText, 640, 309, badgeText.length > 12 ? 14 : 17, AMBER, "center", 900);
  } else {
    text(ctx, `BEST ${scoreText(best)}`, 640, 309, 17, AMBER, "center", 800);
  }

  const fired = Math.max(0, n(state.shotsFired));
  const accuracy = fired ? clamp(n(state.shotsHit) / fired * 100, 0, 100) : 0;
  // Chain and multiplier are separate stats: MAX CHAIN counts kills in the
  // longest chain, BEST MULTIPLIER is the highest combo multiplier (capped
  // at x8) — never one ambiguous "BEST COMBO xN".
  const stats = [
    ["WAVES CLEARED", String(Math.max(0, Math.floor(n(state.wavesCleared, waveNumber(state) - 1))))],
    ["KILLS", scoreText(state.kills)],
    ["ACCURACY", `${accuracy.toFixed(1)}%`],
    ["BEST MULTIPLIER", `x${Math.max(1, Math.floor(n(state.bestMultiplier, 1)))}`],
    ["MAX CHAIN", `${Math.max(0, Math.floor(n(state.bestCombo, 0)))} KILLS`],
    ["ORE FORGED", scoreText(state.oreCollected)],
    ["FORGES", String(Math.max(0, Math.floor(n(state.totalCores, 0))))],
    ["TIME SURVIVED", clockText(state.time ?? state.elapsed)]
  ];

  ctx.fillStyle = "#293347";
  ctx.fillRect(331, 333, 618, 1);
  ctx.fillRect(640, 350, 1, 198);
  stats.forEach(([label, value], index) => {
    const x = index % 2 === 0 ? 482 : 799;
    const y = 356 + Math.floor(index / 2) * 54;
    text(ctx, label, x, y, 13, "#96b0c9", "center", 800);
    text(ctx, value, x, y + 27, 26, WHITE, "center", 800, 260);
  });

  text(ctx, "PRESS ENTER TO RETRY · CLICK TO RETRY", 640, 566, 22, "#d8f7ff", "center", 800, 650);
  const cause = state.deathCause ? String(state.deathCause).toUpperCase() : null;
  if (cause) {
    text(ctx, `FELLED BY ${cause}`, 640, 590, 14, "#ff9d7a", "center", 800, 650);
  }
  if (n(state.creditsUsed, 0) > 0) {
    text(ctx, `CREDITS USED: ${Math.floor(n(state.creditsUsed))} — CONTINUED RUN — COUNTS TOWARD CONTINUED BEST`, 640, 608, 12, DIM, "center", 700, 650);
  }
  if (n(state.credits, 0) > 0 && !won) {
    text(ctx, `OR PRESS C TO SPEND 1 CREDIT AND REFORGE THE SHIP (${Math.floor(n(state.credits))} LEFT)`, 640, 626, 13, AMBER, "center", 800, 650);
  }
}

export function createRenderer(canvas) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("NOVA ANVIL requires a 2D canvas context.");
  const assets = makeBackground(canvas);
  backgroundCache.set(canvas, assets);

  function draw(state = {}, screen = SCREEN_TITLE, best = 0, mouse = null) {
    const current = state ?? {};
    const time = n(current.renderTime ?? current.time ?? current.elapsed);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.shadowBlur = 0;
    ctx.setLineDash([]);
    drawBackground(ctx, time, assets);

    if (screen === SCREEN_TITLE) {
      drawTitle(ctx, current, time, best);
      return;
    }

    drawWorld(ctx, current, time, mouse);
    drawTopBar(ctx, current, best);
    drawObjectives(ctx, current);
    drawCores(ctx, current);
    drawBottomBar(ctx, current);
    drawBossHud(ctx, current.boss);
    if (screen === SCREEN_PLAY) drawWaveBanner(ctx, current, time);
    if (screen === SCREEN_PLAY && current.forgeChoice) drawForgeChoice(ctx, current, time, mouse);
    if (screen === SCREEN_PAUSED) drawPaused(ctx);
    if (screen === SCREEN_OVER) drawGameOver(ctx, current, best);
  }

  return { draw };
}
