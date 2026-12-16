// TWIN MARKET — an original spot-the-difference game.
// Two procedurally painted market scenes sit side by side. The twin
// carries a handful of quiet mutations: a lantern changes colour, a
// crate vanishes, a sign flips, a cat moves. Find them all.
//
// Everything is drawn with canvas paths at runtime: no images, no
// network, no libraries. Scenes are seeded, so a level always paints
// the same picture and the same differences.

const W = 560;
const H = 420;

// ---------------------------------------------------------------- rng
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const range = (rng, lo, hi) => lo + rng() * (hi - lo);

// ------------------------------------------------------------- levels
const LEVELS = [
  { name: "Morning Stalls", seed: 1103, diffs: 5, sky: ["#f7d9a8", "#f3b98a"], ground: "#c98d5f", roof: "#a34a3f", night: false },
  { name: "Harbor Market", seed: 2207, diffs: 6, sky: ["#bfe0ea", "#e8f3e2"], ground: "#9db38a", roof: "#3f6d8e", night: false },
  { name: "Paper Lantern Row", seed: 3311, diffs: 7, sky: ["#f6c6b8", "#f9e3c0"], ground: "#b07a56", roof: "#7a4a6d", night: false },
  { name: "Night Bazaar", seed: 4417, diffs: 8, sky: ["#232946", "#3b4470"], ground: "#4a4360", roof: "#2c3350", night: true },
  { name: "Snow Fair", seed: 5521, diffs: 10, sky: ["#dfeaf2", "#f4f8fa"], ground: "#eef3f6", roof: "#5d7d99", night: false },
  { name: "Dawn Observatory Fair", seed: 6637, diffs: 12, sky: ["#f2b8a0", "#fbe8c8"], ground: "#a87f5f", roof: "#46586e", night: false },
];

const PALETTE = ["#c75146", "#e0a458", "#2e7d6b", "#3f6d8e", "#7a4a6d", "#d97b8f", "#5d8a4a", "#e5d26b"];

// --------------------------------------------------------- scene model
// A scene is a flat list of props. Each prop knows how to paint itself
// and carries the values a mutation can change (colour, presence,
// flip, count, position). The twin is the same list with a few props
// mutated; a difference is one mutated prop.

function buildScene(level) {
  const rng = mulberry32(level.seed);
  const props = [];
  const add = (kind, x, y, s, extra = {}) =>
    props.push({ id: props.length, kind, x, y, s, color: pick(rng, PALETTE), flip: false, count: 3, present: true, ...extra });

  // sky furniture
  add("sun", range(rng, 430, 510), range(rng, 42, 78), range(rng, 24, 32));
  for (let i = 0; i < 4; i++) add("cloud", range(rng, 40, 500), range(rng, 30, 95), range(rng, 26, 44));
  for (let i = 0; i < 5; i++) add("bird", range(rng, 40, 520), range(rng, 36, 120), range(rng, 9, 14));

  // rooftops row
  for (let i = 0; i < 4; i++) {
    const x = 30 + i * 135 + range(rng, -8, 8);
    add("house", x, 196, range(rng, 92, 112), { color: level.roof });
    add("window", x + range(rng, -26, 26), range(rng, 168, 186), 13);
  }

  // lantern strings across the street
  for (let row = 0; row < 2; row++) {
    const y = 128 + row * 44;
    for (let i = 0; i < 6; i++) {
      add("lantern", 52 + i * 92 + range(rng, -10, 10), y + Math.sin(i * 1.1 + row) * 7, range(rng, 13, 17));
    }
  }

  // market stalls
  for (let i = 0; i < 3; i++) {
    const x = 92 + i * 188 + range(rng, -12, 12);
    add("stall", x, 318, range(rng, 118, 132));
    add("sign", x + range(rng, -38, 38), 252, 17);
    add("crates", x + range(rng, -58, -40), 356, 15, { count: 2 + Math.floor(rng() * 3) });
    add("jars", x + range(rng, 34, 56), 352, 13, { count: 2 + Math.floor(rng() * 3) });
    add("fruitPile", x + range(rng, -16, 16), 330, 19);
  }

  // street life
  add("cat", range(rng, 60, 500), 388, 17);
  add("bicycle", range(rng, 70, 470), 384, 30);
  add("lampPost", range(rng, 36, 70), 330, 34);
  add("lampPost", range(rng, 490, 528), 330, 34);
  for (let i = 0; i < 6; i++) add("flowerPot", range(rng, 30, 530), range(rng, 382, 402), range(rng, 11, 15));
  for (let i = 0; i < 4; i++) add("flag", 70 + i * 140 + range(rng, -14, 14), 108, 15);

  return props;
}

// ------------------------------------------------------------ mutation
const MUTATIONS = ["recolor", "vanish", "flip", "count", "shift", "grow"];

function mutateScene(level) {
  const original = buildScene(level);
  const rng = mulberry32(level.seed * 7 + 13);
  const twin = original.map((p) => ({ ...p }));
  const candidates = twin.filter((p) => p.kind !== "house" && p.kind !== "stall");
  const diffs = [];
  const used = new Set();

  let guard = 0;
  while (diffs.length < level.diffs && guard++ < 400) {
    const prop = pick(rng, candidates);
    if (used.has(prop.id)) continue;
    // keep differences apart so one click cannot claim two
    if (diffs.some((d) => Math.hypot(d.x - prop.x, d.y - prop.y) < 58)) continue;
    const kind = pick(rng, MUTATIONS);
    if (kind === "count" && prop.count === undefined) continue;
    if (kind === "flip" && (prop.kind === "sun" || prop.kind === "cloud")) continue;

    const before = { ...prop };
    if (kind === "recolor") {
      let next = pick(rng, PALETTE);
      if (next === prop.color) next = PALETTE[(PALETTE.indexOf(next) + 3) % PALETTE.length];
      prop.color = next;
    } else if (kind === "vanish") {
      prop.present = false;
    } else if (kind === "flip") {
      prop.flip = !prop.flip;
    } else if (kind === "count") {
      prop.count = prop.count >= 4 ? prop.count - 2 : prop.count + 2;
    } else if (kind === "shift") {
      prop.x += prop.x < W / 2 ? 34 : -34;
    } else if (kind === "grow") {
      prop.s *= 1.45;
    }
    used.add(prop.id);
    diffs.push({
      id: prop.id,
      kind,
      x: (before.x + prop.x) / 2,
      y: prop.y,
      r: Math.max(26, prop.s * 1.25),
      found: false,
    });
  }
  return { original, twin, diffs };
}

// ------------------------------------------------------------- painting
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

function paintBackdrop(ctx, level) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  sky.addColorStop(0, level.sky[0]);
  sky.addColorStop(1, level.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  if (level.night) {
    const rng = mulberry32(level.seed + 99);
    ctx.fillStyle = "rgba(255,244,214,0.9)";
    for (let i = 0; i < 70; i++) {
      ctx.beginPath();
      ctx.arc(rng() * W, rng() * 190, rng() * 1.6 + 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // distant hills
  ctx.fillStyle = level.night ? "#2f3757" : "rgba(120,140,110,0.45)";
  ctx.beginPath();
  ctx.moveTo(0, 216);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 196 + Math.sin(x * 0.021 + level.seed) * 16);
  ctx.lineTo(W, 250); ctx.lineTo(0, 250);
  ctx.closePath(); ctx.fill();

  // street
  ctx.fillStyle = level.ground;
  ctx.fillRect(0, 318, W, H - 318);
  ctx.fillStyle = "rgba(0,0,0,0.08)";
  for (let x = 12; x < W; x += 46) ctx.fillRect(x, 356 + ((x * 7) % 40), 30, 3);
  ctx.fillRect(0, 318, W, 4);
}

const painters = {
  sun(ctx, p, level) {
    ctx.save();
    if (level.night) {
      ctx.fillStyle = "#f4ead2";
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 0.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = level.sky[0];
      ctx.beginPath(); ctx.arc(p.x + p.s * 0.38, p.y - p.s * 0.22, p.s * 0.68, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = "rgba(224,164,88,0.75)";
      ctx.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * p.s * 1.15, p.y + Math.sin(a) * p.s * 1.15);
        ctx.lineTo(p.x + Math.cos(a) * p.s * 1.5, p.y + Math.sin(a) * p.s * 1.5);
        ctx.stroke();
      }
      ctx.fillStyle = "#f2c14e";
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f7d98a";
      ctx.beginPath(); ctx.arc(p.x - p.s * 0.25, p.y - p.s * 0.25, p.s * 0.55, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  cloud(ctx, p, level) {
    ctx.fillStyle = level.night ? "rgba(90,100,140,0.8)" : "rgba(255,252,246,0.92)";
    for (const [dx, dy, r] of [[-0.9, 0.15, 0.55], [0, -0.2, 0.8], [0.9, 0.15, 0.6], [0.2, 0.3, 0.7]]) {
      ctx.beginPath();
      ctx.arc(p.x + dx * p.s, p.y + dy * p.s, r * p.s, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  bird(ctx, p) {
    ctx.strokeStyle = "#3c4a57";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    const f = p.flip ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(p.x - p.s * f, p.y);
    ctx.quadraticCurveTo(p.x - p.s * 0.4 * f, p.y - p.s * 0.8, p.x, p.y);
    ctx.quadraticCurveTo(p.x + p.s * 0.4 * f, p.y - p.s * 0.8, p.x + p.s * f, p.y);
    ctx.stroke();
  },

  house(ctx, p, level) {
    const w = p.s, h = 118;
    ctx.fillStyle = level.night ? "#39415f" : "#f3e5cd";
    ctx.fillRect(p.x - w / 2, p.y - h / 2, w, h);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2 - 10, p.y - h / 2);
    ctx.lineTo(p.x, p.y - h / 2 - 42);
    ctx.lineTo(p.x + w / 2 + 10, p.y - h / 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.fillRect(p.x - w / 2, p.y + h / 2 - 8, w, 8);
    // door
    ctx.fillStyle = shade(p.color, 0.75);
    ctx.fillRect(p.x - 11, p.y + h / 2 - 44, 22, 44);
    ctx.fillStyle = "#f2c14e";
    ctx.beginPath(); ctx.arc(p.x + 6, p.y + h / 2 - 22, 2.4, 0, Math.PI * 2); ctx.fill();
  },

  window(ctx, p, level) {
    ctx.fillStyle = level.night ? "#ffd98a" : "#bcd6de";
    ctx.fillRect(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
    ctx.strokeStyle = "#6d5f47";
    ctx.lineWidth = 2.4;
    ctx.strokeRect(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - p.s); ctx.lineTo(p.x, p.y + p.s);
    ctx.moveTo(p.x - p.s, p.y); ctx.lineTo(p.x + p.s, p.y);
    ctx.stroke();
    // flower box under the sill
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.s, p.y + p.s + 2, p.s * 2, 6);
  },

  lantern(ctx, p, level) {
    ctx.strokeStyle = "rgba(60,50,40,0.65)";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - p.s - 16); ctx.lineTo(p.x, p.y - p.s); ctx.stroke();
    if (level.night) {
      const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.s * 2.6);
      glow.addColorStop(0, "rgba(255,205,120,0.55)");
      glow.addColorStop(1, "rgba(255,205,120,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.s * 0.82, p.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shade(p.color, 0.7);
    ctx.lineWidth = 1.4;
    for (const k of [-0.5, 0, 0.5]) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, Math.abs(k) * p.s + 2, p.s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#e0a458";
    ctx.fillRect(p.x - 5, p.y - p.s - 4, 10, 5);
    ctx.fillRect(p.x - 5, p.y + p.s - 1, 10, 5);
    ctx.strokeStyle = "#c75146";
    ctx.beginPath(); ctx.moveTo(p.x, p.y + p.s + 4); ctx.lineTo(p.x, p.y + p.s + 13); ctx.stroke();
  },

  flag(ctx, p) {
    const f = p.flip ? -1 : 1;
    ctx.strokeStyle = "#5d4c36";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 26); ctx.lineTo(p.x, p.y + 30); ctx.stroke();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 26);
    ctx.quadraticCurveTo(p.x + 20 * f, p.y - 20, p.x + 34 * f, p.y - 14);
    ctx.quadraticCurveTo(p.x + 18 * f, p.y - 8, p.x, p.y - 2);
    ctx.closePath(); ctx.fill();
  },

  stall(ctx, p) {
    const w = p.s;
    // posts and counter
    ctx.fillStyle = "#7a5a3d";
    ctx.fillRect(p.x - w / 2, p.y - 66, 7, 92);
    ctx.fillRect(p.x + w / 2 - 7, p.y - 66, 7, 92);
    ctx.fillStyle = "#966f47";
    ctx.fillRect(p.x - w / 2 - 4, p.y - 8, w + 8, 34);
    ctx.fillStyle = "rgba(0,0,0,0.14)";
    ctx.fillRect(p.x - w / 2 - 4, p.y + 18, w + 8, 8);
    // striped awning
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? "#f6efe3" : p.color;
      const x0 = p.x - w / 2 - 12 + (i * (w + 24)) / 6;
      ctx.beginPath();
      ctx.moveTo(x0, p.y - 66);
      ctx.lineTo(x0 + (w + 24) / 6, p.y - 66);
      ctx.lineTo(x0 + (w + 24) / 6 - 6, p.y - 92);
      ctx.lineTo(x0 - 6, p.y - 92);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = shade(p.color, 0.8);
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(p.x - w / 2 - 6 + (i * (w + 12)) / 6, p.y - 64, 7, 0, Math.PI);
      ctx.fill();
    }
  },

  sign(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.flip ? 0.16 : -0.05);
    ctx.fillStyle = "#f6efe3";
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3;
    const w = p.s * 2.1, h = p.s * 1.25;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = p.color;
    ctx.font = `bold ${Math.round(p.s * 0.72)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p.flip ? "SALE" : "FRESH", 0, 1);
    ctx.restore();
  },

  crates(ctx, p) {
    for (let i = 0; i < p.count; i++) {
      const x = p.x + (i % 2) * p.s * 1.15 - p.s * 0.5;
      const y = p.y - Math.floor(i / 2) * p.s * 1.1;
      ctx.fillStyle = i % 2 ? shade(p.color, 1.05) : "#b98a5a";
      ctx.fillRect(x, y - p.s, p.s * 1.05, p.s);
      ctx.strokeStyle = "rgba(70,50,30,0.7)";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x, y - p.s, p.s * 1.05, p.s);
      ctx.beginPath();
      ctx.moveTo(x, y - p.s); ctx.lineTo(x + p.s * 1.05, y);
      ctx.moveTo(x + p.s * 1.05, y - p.s); ctx.lineTo(x, y);
      ctx.stroke();
    }
  },

  jars(ctx, p) {
    for (let i = 0; i < p.count; i++) {
      const x = p.x + i * p.s * 1.25 - p.count * p.s * 0.6;
      ctx.fillStyle = i % 2 ? p.color : shade(p.color, 1.25);
      ctx.beginPath();
      ctx.roundRect(x, p.y - p.s * 1.7, p.s * 0.95, p.s * 1.7, 5);
      ctx.fill();
      ctx.fillStyle = "#6d5f47";
      ctx.fillRect(x + 2, p.y - p.s * 1.95, p.s * 0.95 - 4, p.s * 0.32);
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(x + 3, p.y - p.s * 1.5, 4, p.s * 1.1);
    }
  },

  fruitPile(ctx, p) {
    ctx.fillStyle = "#8a623f";
    ctx.beginPath();
    ctx.moveTo(p.x - p.s * 1.5, p.y);
    ctx.lineTo(p.x + p.s * 1.5, p.y);
    ctx.lineTo(p.x + p.s * 1.1, p.y + 13);
    ctx.lineTo(p.x - p.s * 1.1, p.y + 13);
    ctx.closePath(); ctx.fill();
    const rows = [5, 4, 3];
    rows.forEach((n, row) => {
      for (let i = 0; i < n; i++) {
        const x = p.x + (i - (n - 1) / 2) * p.s * 0.62;
        const y = p.y - 4 - row * p.s * 0.5;
        ctx.fillStyle = (i + row) % 3 ? p.color : shade(p.color, 1.3);
        ctx.beginPath(); ctx.arc(x, y, p.s * 0.34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#4a6b3a";
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x, y - p.s * 0.3); ctx.lineTo(x + 3, y - p.s * 0.48); ctx.stroke();
      }
    });
  },

  cat(ctx, p) {
    const f = p.flip ? -1 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(f, 1);
    ctx.fillStyle = p.color;
    // tail
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-p.s * 0.9, -4);
    ctx.quadraticCurveTo(-p.s * 1.5, -p.s * 0.9, -p.s * 1.15, -p.s * 1.6);
    ctx.stroke();
    // body and head
    ctx.beginPath(); ctx.ellipse(0, -p.s * 0.45, p.s * 0.95, p.s * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(p.s * 0.85, -p.s * 0.95, p.s * 0.52, 0, Math.PI * 2); ctx.fill();
    // ears
    for (const dx of [0.5, 1.15]) {
      ctx.beginPath();
      ctx.moveTo(p.s * dx, -p.s * 1.3);
      ctx.lineTo(p.s * (dx + 0.18), -p.s * 1.75);
      ctx.lineTo(p.s * (dx + 0.38), -p.s * 1.28);
      ctx.closePath(); ctx.fill();
    }
    // legs
    ctx.fillRect(-p.s * 0.7, -p.s * 0.35, 6, p.s * 0.4);
    ctx.fillRect(p.s * 0.45, -p.s * 0.35, 6, p.s * 0.4);
    // eye
    ctx.fillStyle = "#26313d";
    ctx.beginPath(); ctx.arc(p.s * 1.02, -p.s * 1.0, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  bicycle(ctx, p) {
    const f = p.flip ? -1 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(f, 1);
    ctx.strokeStyle = "#37424e";
    ctx.lineWidth = 3;
    for (const dx of [-p.s * 0.85, p.s * 0.85]) {
      ctx.beginPath(); ctx.arc(dx, -p.s * 0.42, p.s * 0.42, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(dx, -p.s * 0.42, 3, 0, Math.PI * 2); ctx.fillStyle = "#37424e"; ctx.fill();
    }
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-p.s * 0.85, -p.s * 0.42);
    ctx.lineTo(-p.s * 0.1, -p.s * 0.42);
    ctx.lineTo(p.s * 0.55, -p.s * 1.05);
    ctx.lineTo(-p.s * 0.35, -p.s * 1.05);
    ctx.closePath(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.s * 0.55, -p.s * 1.05); ctx.lineTo(p.s * 0.85, -p.s * 0.42);
    ctx.moveTo(-p.s * 0.35, -p.s * 1.05); ctx.lineTo(-p.s * 0.85, -p.s * 0.42);
    ctx.stroke();
    // seat, bars, basket
    ctx.strokeStyle = "#37424e";
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-p.s * 0.5, -p.s * 1.18); ctx.lineTo(-p.s * 0.18, -p.s * 1.18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.s * 0.5, -p.s * 1.2); ctx.lineTo(p.s * 0.72, -p.s * 1.28); ctx.stroke();
    ctx.fillStyle = "#b98a5a";
    ctx.beginPath();
    ctx.moveTo(p.s * 0.62, -p.s * 1.02);
    ctx.lineTo(p.s * 1.05, -p.s * 1.02);
    ctx.lineTo(p.s * 0.97, -p.s * 0.68);
    ctx.lineTo(p.s * 0.7, -p.s * 0.68);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  },

  lampPost(ctx, p, level) {
    ctx.strokeStyle = "#37424e";
    ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(p.x, p.y + 62); ctx.lineTo(p.x, p.y - p.s * 1.5); ctx.stroke();
    ctx.lineWidth = 3.4;
    const f = p.flip ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - p.s * 1.5);
    ctx.quadraticCurveTo(p.x + 16 * f, p.y - p.s * 1.72, p.x + 26 * f, p.y - p.s * 1.5);
    ctx.stroke();
    if (level.night) {
      const glow = ctx.createRadialGradient(p.x + 26 * f, p.y - p.s * 1.34, 2, p.x + 26 * f, p.y - p.s * 1.34, 52);
      glow.addColorStop(0, "rgba(255,215,140,0.65)");
      glow.addColorStop(1, "rgba(255,215,140,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x + 26 * f, p.y - p.s * 1.34, 52, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = level.night ? "#ffd98a" : p.color;
    ctx.beginPath(); ctx.arc(p.x + 26 * f, p.y - p.s * 1.34, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#37424e";
    ctx.lineWidth = 2;
    ctx.stroke();
  },

  flowerPot(ctx, p) {
    ctx.fillStyle = "#a85f3f";
    ctx.beginPath();
    ctx.moveTo(p.x - p.s * 0.8, p.y - p.s * 0.5);
    ctx.lineTo(p.x + p.s * 0.8, p.y - p.s * 0.5);
    ctx.lineTo(p.x + p.s * 0.55, p.y + p.s * 0.7);
    ctx.lineTo(p.x - p.s * 0.55, p.y + p.s * 0.7);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#4a6b3a";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(p.x + i * p.s * 0.42, p.y - p.s * 0.85, p.s * 0.34, p.s * 0.5, i * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 1 ? shade(p.color, 1.25) : p.color;
      ctx.beginPath();
      ctx.arc(p.x + (i - 1) * p.s * 0.55, p.y - p.s * 1.25 - (i === 1 ? 4 : 0), p.s * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
  },
};

function paintScene(ctx, level, props) {
  paintBackdrop(ctx, level);
  // lantern strings behind the props
  ctx.strokeStyle = "rgba(60,50,40,0.5)";
  ctx.lineWidth = 1.6;
  for (const y of [112, 156]) {
    ctx.beginPath();
    ctx.moveTo(0, y - 14);
    ctx.quadraticCurveTo(W / 2, y + 22, W, y - 14);
    ctx.stroke();
  }
  const order = ["sun", "cloud", "bird", "house", "window", "flag", "lantern", "stall", "sign", "crates", "jars", "fruitPile", "lampPost", "bicycle", "flowerPot", "cat"];
  for (const kind of order) {
    for (const p of props) {
      if (p.kind === kind && p.present) painters[kind](ctx, p, level);
    }
  }
}

// ---------------------------------------------------------------- audio
let audioCtx = null;
let soundOn = true;

function tone(freq, delay, dur, type = "sine", gain = 0.12) {
  if (!soundOn) return;
  audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
  const t = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const amp = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

const sfx = {
  found: () => { tone(880, 0, 0.22); tone(1318, 0.09, 0.3); },
  miss: () => tone(196, 0, 0.2, "triangle", 0.08),
  hint: () => { tone(1046, 0, 0.16); tone(1046, 0.18, 0.16); },
  clear: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.42)),
};

// ----------------------------------------------------------------- game
const $ = (id) => document.getElementById(id);
const leftCtx = $("leftCanvas").getContext("2d");
const rightCtx = $("rightCanvas").getContext("2d");

const state = {
  levelIndex: 0,
  scene: null,
  score: 0,
  streak: 0,
  hints: 3,
  startedAt: 0,
  elapsed: 0,
  timerId: null,
  ring: { x: W / 2, y: H / 2 },
  hintPulse: null,
  misses: [],
  done: new Set(),
};

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function remaining() {
  return state.scene.diffs.filter((d) => !d.found).length;
}

function drawMarkers(ctx) {
  for (const d of state.scene.diffs) {
    if (!d.found) continue;
    ctx.strokeStyle = "#c75146";
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(255,250,240,0.85)";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.78 + 3.4, 0, Math.PI * 2); ctx.stroke();
  }
  for (const miss of state.misses) {
    const age = (performance.now() - miss.at) / 600;
    if (age >= 1) continue;
    ctx.strokeStyle = `rgba(60,70,84,${1 - age})`;
    ctx.lineWidth = 3;
    const r = 9 + age * 8;
    ctx.beginPath();
    ctx.moveTo(miss.x - r, miss.y - r); ctx.lineTo(miss.x + r, miss.y + r);
    ctx.moveTo(miss.x + r, miss.y - r); ctx.lineTo(miss.x - r, miss.y + r);
    ctx.stroke();
  }
  if (state.hintPulse) {
    const age = (performance.now() - state.hintPulse.at) / 1400;
    if (age < 1) {
      const d = state.hintPulse.diff;
      ctx.strokeStyle = `rgba(224,164,88,${1 - age})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * (0.5 + age * 1.1), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      state.hintPulse = null;
    }
  }
  // keyboard ring
  ctx.strokeStyle = "rgba(46,125,107,0.9)";
  ctx.lineWidth = 2.6;
  ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.arc(state.ring.x, state.ring.y, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
}

function render() {
  const level = LEVELS[state.levelIndex];
  paintScene(leftCtx, level, state.scene.original);
  paintScene(rightCtx, level, state.scene.twin);
  drawMarkers(leftCtx);
  drawMarkers(rightCtx);
  $("levelName").textContent = `${state.levelIndex + 1}. ${level.name}`;
  $("remaining").textContent = remaining();
  $("score").textContent = state.score;
  $("streak").textContent = `×${state.streak}`;
  $("hintsLeft").textContent = state.hints;
  $("hintBtn").disabled = state.hints <= 0 || remaining() === 0;
}

function animate() {
  render();
  if (state.misses.some((m) => performance.now() - m.at < 600) || state.hintPulse) {
    requestAnimationFrame(animate);
  }
}

function say(text) {
  $("message").textContent = text;
}

function startLevel(index, keepScore = true) {
  state.levelIndex = index;
  state.scene = mutateScene(LEVELS[index]);
  state.hints = 3;
  state.streak = 0;
  state.misses = [];
  state.hintPulse = null;
  if (!keepScore) state.score = 0;
  state.startedAt = performance.now();
  state.elapsed = 0;
  $("timer").textContent = "0:00";
  clearInterval(state.timerId);
  state.timerId = setInterval(() => {
    state.elapsed = (performance.now() - state.startedAt) / 1000;
    $("timer").textContent = fmtTime(state.elapsed);
  }, 250);
  $("overlay").hidden = true;
  buildLevelButtons();
  render();
  say(`Find ${state.scene.diffs.length} differences in ${LEVELS[index].name}. Click either picture.`);
}

function buildLevelButtons() {
  const box = $("levels");
  box.innerHTML = "";
  LEVELS.forEach((level, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = `${i + 1} ${level.name}`;
    if (i === state.levelIndex) btn.className = "current";
    else if (state.done.has(i)) btn.className = "done";
    btn.addEventListener("click", () => startLevel(i));
    box.appendChild(btn);
  });
}

function levelClear() {
  clearInterval(state.timerId);
  state.done.add(state.levelIndex);
  const timeBonus = Math.max(0, 300 - Math.floor(state.elapsed) * 2);
  state.score += timeBonus;
  sfx.clear();
  const last = state.levelIndex === LEVELS.length - 1;
  $("overlayTitle").textContent = last ? "Market mastered!" : "Level clear";
  $("overlayText").textContent =
    `${LEVELS[state.levelIndex].name} solved in ${fmtTime(state.elapsed)} · time bonus +${timeBonus} · score ${state.score}`;
  $("overlayBtn").textContent = last ? "Play again from level 1" : "Next level";
  $("overlay").hidden = false;
  buildLevelButtons();
  render();
}

function guess(x, y) {
  if (!$("overlay").hidden) return;
  const hit = state.scene.diffs.find(
    (d) => !d.found && Math.hypot(d.x - x, d.y - y) <= d.r,
  );
  if (hit) {
    hit.found = true;
    state.streak += 1;
    const gained = 100 + (state.streak - 1) * 25;
    state.score += gained;
    sfx.found();
    say(`Found one (+${gained}). ${remaining()} to go.`);
    render();
    if (remaining() === 0) levelClear();
  } else {
    state.streak = 0;
    state.score = Math.max(0, state.score - 15);
    state.misses.push({ x, y, at: performance.now() });
    sfx.miss();
    say("Nothing different there (−15). Keep looking.");
    animate();
  }
}

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}

for (const canvas of [$("leftCanvas"), $("rightCanvas")]) {
  canvas.addEventListener("click", (event) => {
    const { x, y } = canvasPoint(canvas, event);
    state.ring = { x, y };
    guess(x, y);
  });
}

$("hintBtn").addEventListener("click", () => {
  const left = state.scene.diffs.filter((d) => !d.found);
  if (!left.length || state.hints <= 0) return;
  state.hints -= 1;
  state.score = Math.max(0, state.score - 40);
  state.hintPulse = { diff: left[0], at: performance.now() };
  sfx.hint();
  say("A golden ring pulses near one difference (−40).");
  animate();
});

$("soundBtn").addEventListener("click", () => {
  soundOn = !soundOn;
  $("soundBtn").textContent = soundOn ? "Sound on" : "Sound off";
});

$("restartBtn").addEventListener("click", () => startLevel(state.levelIndex));
$("overlayBtn").addEventListener("click", () => {
  const next = (state.levelIndex + 1) % LEVELS.length;
  startLevel(next, next !== 0);
});

window.addEventListener("keydown", (event) => {
  const step = event.shiftKey ? 42 : 16;
  const moves = {
    ArrowLeft: [-step, 0], ArrowRight: [step, 0],
    ArrowUp: [0, -step], ArrowDown: [0, step],
  };
  if (moves[event.key]) {
    state.ring.x = Math.min(W - 10, Math.max(10, state.ring.x + moves[event.key][0]));
    state.ring.y = Math.min(H - 10, Math.max(10, state.ring.y + moves[event.key][1]));
    render();
    event.preventDefault();
  } else if (event.key === "Enter" || event.key === " ") {
    guess(state.ring.x, state.ring.y);
    event.preventDefault();
  } else if (event.key.toLowerCase() === "h") {
    $("hintBtn").click();
  }
});

// ------------------------------------------------------- screenshot mode
// ?shot=cover|hint|night|victory stages a deterministic frame so the
// hand-in screenshots are real renders of this code.
function stageShot(name) {
  if (name === "night") {
    startLevel(3);
    state.scene.diffs.slice(0, 3).forEach((d) => { d.found = true; });
    state.score = 350;
    state.streak = 3;
  } else if (name === "hint") {
    startLevel(2);
    state.scene.diffs.slice(0, 2).forEach((d) => { d.found = true; });
    state.score = 225;
    state.streak = 2;
    state.hints = 2;
    state.hintPulse = { diff: state.scene.diffs[2], at: performance.now() - 500 };
  } else if (name === "victory") {
    startLevel(5);
    state.scene.diffs.forEach((d) => { d.found = true; });
    state.score = 1840;
    state.elapsed = 96;
    $("timer").textContent = fmtTime(96);
    clearInterval(state.timerId);
    state.done.add(5);
    $("overlayTitle").textContent = "Market mastered!";
    $("overlayText").textContent = "Dawn Observatory Fair solved in 1:36 · time bonus +108 · score 1840";
    $("overlayBtn").textContent = "Play again from level 1";
    $("overlay").hidden = false;
    buildLevelButtons();
  } else {
    startLevel(0);
    state.scene.diffs[0].found = true;
    state.score = 100;
    state.streak = 1;
  }
  render();
}

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
if (shot) stageShot(shot);
else startLevel(0);

// exposed for the self-test in main.ts documentation and debugging
window.__twinMarket = { LEVELS, buildScene, mutateScene, state };
