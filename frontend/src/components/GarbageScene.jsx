import { useEffect, useRef } from "react";

/* ---------- palette (same walnut / dove / fuchsia as the rest of the site) ---------- */

const DOVE = "201,197,191";
const FUCH = "255,45,149";
const TONES = ["#c9c5bf", "#b3aea6", "#9d978f", "#8a847c"];
const KINDS = ["bag", "bag", "bag", "box", "bottle", "can", "peel", "paper", "paper"];

/* ---------- small helpers ---------- */

function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
function bounce(x) {
  const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) { x -= 1.5 / d; return n * x * x + 0.75; }
  if (x < 2.5 / d) { x -= 2.25 / d; return n * x * x + 0.9375; }
  x -= 2.625 / d; return n * x * x + 0.984375;
}

// soft round glow, drawn once and stamped for every glowing particle
function makeGlow(rgb) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${rgb},1)`);
  gr.addColorStop(0.25, `rgba(${rgb},0.5)`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return c;
}

/* ---------- the pile: a heap of rubbish, laid out in units of the pile width ---------- */

const ITEMS = (() => {
  const r = rng(11), out = [];
  for (let i = 0; i < 30; i++) {
    const heap = i < 24;
    const nx = (r() + r() - 1) * 0.5 * (heap ? 1 : 1.25);
    const prof = 0.5 * (1 - Math.pow(Math.min(1, Math.abs(nx) / 0.5), 1.6));
    const lift = heap ? prof * (0.15 + r() * 0.85) : 0;
    const size = 0.25 - 0.1 * (lift / 0.5) + r() * 0.05;
    out.push({
      kind: KINDS[Math.floor(r() * KINDS.length)],
      nx, lift, size,
      rot: (r() - 0.5) * 1.6,
      tone: TONES[Math.floor(r() * TONES.length)],
      accent: r() < 0.35,
      seed: Math.floor(r() * 1e6),
      z: lift + r() * 0.05,
    });
  }
  out.sort((a, b) => b.z - a.z); // high ones first, so low ones overlap them
  return out;
})();

const crease = (g, s, r) => {
  g.strokeStyle = "rgba(42,29,22,.35)";
  g.lineWidth = Math.max(1, s * 0.015);
  for (let i = 0; i < 3; i++) {
    const y = -0.1 * s + i * 0.14 * s;
    g.beginPath();
    g.moveTo(-0.3 * s + r() * 0.1 * s, y);
    g.quadraticCurveTo(0, y + 0.08 * s, 0.3 * s - r() * 0.1 * s, y - 0.02 * s);
    g.stroke();
  }
};

const DRAW = {
  bag(g, s, tone, acc, r) {
    g.fillStyle = tone;
    g.beginPath();
    g.moveTo(-0.1 * s, -0.36 * s);
    g.bezierCurveTo(-0.58 * s, -0.18 * s, -0.56 * s, 0.42 * s, -0.04 * s, 0.44 * s);
    g.bezierCurveTo(0.56 * s, 0.46 * s, 0.58 * s, -0.16 * s, 0.1 * s, -0.36 * s);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(-0.1 * s, -0.36 * s); g.lineTo(-0.2 * s, -0.5 * s); g.lineTo(-0.03 * s, -0.4 * s);
    g.lineTo(0.1 * s, -0.52 * s); g.lineTo(0.1 * s, -0.36 * s);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(255,255,255,.16)";
    g.beginPath(); g.ellipse(-0.17 * s, -0.02 * s, 0.1 * s, 0.2 * s, 0.4, 0, Math.PI * 2); g.fill();
    crease(g, s, r);
    if (acc) { g.fillStyle = `rgb(${FUCH})`; g.fillRect(-0.08 * s, -0.4 * s, 0.16 * s, 0.05 * s); }
  },
  box(g, s, tone, acc, r) {
    g.fillStyle = tone;
    g.fillRect(-0.4 * s, -0.24 * s, 0.8 * s, 0.52 * s);
    g.fillStyle = "rgba(42,29,22,.28)";
    g.beginPath();
    g.moveTo(-0.4 * s, -0.24 * s); g.lineTo(-0.3 * s, -0.34 * s); g.lineTo(0.5 * s, -0.34 * s); g.lineTo(0.4 * s, -0.24 * s);
    g.closePath(); g.fill();
    g.fillRect(-0.05 * s, -0.24 * s, 0.1 * s, 0.52 * s);
    g.fillStyle = "rgba(255,255,255,.12)";
    g.fillRect(-0.4 * s, -0.24 * s, 0.8 * s, 0.07 * s);
    if (acc) { g.fillStyle = `rgb(${FUCH})`; g.fillRect(-0.3 * s, 0.1 * s, 0.18 * s, 0.1 * s); }
    g.strokeStyle = "rgba(42,29,22,.3)"; g.lineWidth = Math.max(1, s * 0.015);
    g.beginPath(); g.moveTo(-0.4 * s, 0.28 * s - r() * 0.08 * s); g.lineTo(0.4 * s, 0.2 * s); g.stroke();
  },
  bottle(g, s, tone, acc) {
    g.fillStyle = tone;
    g.beginPath(); g.roundRect ? g.roundRect(-0.14 * s, -0.1 * s, 0.28 * s, 0.5 * s, 0.06 * s) : g.rect(-0.14 * s, -0.1 * s, 0.28 * s, 0.5 * s); g.fill();
    g.beginPath();
    g.moveTo(-0.14 * s, -0.1 * s); g.quadraticCurveTo(-0.14 * s, -0.2 * s, -0.05 * s, -0.24 * s);
    g.lineTo(0.05 * s, -0.24 * s); g.quadraticCurveTo(0.14 * s, -0.2 * s, 0.14 * s, -0.1 * s);
    g.closePath(); g.fill();
    g.fillRect(-0.05 * s, -0.34 * s, 0.1 * s, 0.12 * s);
    g.fillStyle = acc ? `rgb(${FUCH})` : "rgba(42,29,22,.55)";
    g.fillRect(-0.065 * s, -0.4 * s, 0.13 * s, 0.08 * s);
    g.fillStyle = "rgba(42,29,22,.3)"; g.fillRect(-0.14 * s, 0.05 * s, 0.28 * s, 0.14 * s);
    g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(-0.1 * s, -0.08 * s, 0.04 * s, 0.4 * s);
  },
  can(g, s, tone, acc) {
    g.fillStyle = tone;
    g.fillRect(-0.16 * s, -0.26 * s, 0.32 * s, 0.54 * s);
    g.fillStyle = "rgba(255,255,255,.28)";
    g.beginPath(); g.ellipse(0, -0.26 * s, 0.16 * s, 0.05 * s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = acc ? `rgba(${FUCH},.9)` : "rgba(42,29,22,.35)";
    g.fillRect(-0.16 * s, -0.04 * s, 0.32 * s, 0.14 * s);
    g.fillStyle = "rgba(255,255,255,.2)"; g.fillRect(-0.12 * s, -0.24 * s, 0.04 * s, 0.5 * s);
  },
  peel(g, s, tone, acc) {
    g.lineCap = "round";
    g.strokeStyle = tone; g.lineWidth = 0.14 * s;
    g.beginPath(); g.arc(0, -0.1 * s, 0.34 * s, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
    g.strokeStyle = "rgba(42,29,22,.4)"; g.lineWidth = 0.05 * s;
    g.beginPath(); g.arc(0, -0.1 * s, 0.34 * s, Math.PI * 0.8, Math.PI * 0.86); g.stroke();
    if (acc) { g.strokeStyle = `rgb(${FUCH})`; g.beginPath(); g.arc(0, -0.1 * s, 0.34 * s, Math.PI * 0.45, Math.PI * 0.52); g.stroke(); }
  },
  paper(g, s, tone, acc, r) {
    g.fillStyle = tone;
    g.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, rr = 0.26 * s * (0.7 + 0.3 * r());
      g[i ? "lineTo" : "moveTo"](Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath(); g.fill();
    g.strokeStyle = "rgba(42,29,22,.35)"; g.lineWidth = Math.max(1, s * 0.015);
    for (let i = 0; i < 3; i++) {
      g.beginPath(); g.moveTo((r() - 0.5) * 0.4 * s, (r() - 0.5) * 0.4 * s); g.lineTo((r() - 0.5) * 0.4 * s, (r() - 0.5) * 0.4 * s); g.stroke();
    }
    if (acc) { g.fillStyle = `rgba(${FUCH},.85)`; g.fillRect(-0.08 * s, -0.04 * s, 0.16 * s, 0.07 * s); }
  },
};

/* ---------- component ---------- */

/**
 * Street-corner rubbish heap fixed at the bottom of the page.
 *  - idle:     the heap sits there, a swarm of specks flickers around it
 *              (like the old faulty lamp), the whole pile glitches now and then
 *  - typing:   the swarm gets stirred up for a moment
 *  - loading:  a fuchsia scan sweeps the heap, the swarm goes frantic
 *  - result:   a scan sweeps across, every item breaks into particles and is
 *              sucked into the dustbin, the swarm follows, sparkles are left
 *  - next complaint: fresh rubbish drops back onto the pile
 * Cursor scatters the swarm. "Animation off" / reduced motion: still picture,
 * the clean-up just switches to the clean street without animating.
 */
export default function GarbageScene({ still }) {
  const canvasRef = useRef(null);
  const stillRef = useRef(still);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const canAnimate = () => !reduceMq.matches && !stillRef.current;

    const glowF = makeGlow(FUCH);
    const R = rng(99);

    let w = 0, h = 0, dpr = 1, W = 0, L = 0, ground = 0, pileCX = 0;
    let binCX = 0, binW = 0, binH = 0, mouthX = 0, mouthY = 0;
    let mode = "idle"; // idle | loading | cleaning | clean
    let T = 0, cleanT = 0, frenzy = 1, boost = 0, binBump = 0;
    let auraA = 0.15, auraNext = 0, stainA = 1, starsA = 0;
    let glitch = 0, nextGlitch = 4;
    let raf = 0, last = 0, mx = -999, my = -999;

    const items = ITEMS.map((it) => ({
      ...it, st: "pile", t: 0, delay: 0, launch: 0, dur: 1, u: 0, spin: 0,
      rx: 0, ry: 0, fx: 0, fy: 0, x: 0, y: 0, sc: 1, ex: 0, a: 1, side: 0, sprite: null, pts: [],
    }));

    const swarm = Array.from({ length: 130 }, () => ({
      a: R() * 6.283, w: (0.6 + R() * 1.6) * (R() < 0.5 ? -1 : 1),
      rx: 0.3 + R() * 0.5, ry: 0.15 + R() * 0.4, ph: R() * 6.283,
      size: 1.1 + R() * 2.0, fuch: R() < 0.26,
      al: R(), tal: 1, next: R() * 0.5, st: "orbit", fade: 1,
      ox: 0, oy: 0, ovx: 0, ovy: 0, x: 0, y: 0,
      sx: 0, sy: 0, cx: 0, cy: 0, u: 0, dur: 1, suckAt: 0,
    }));

    const stars = Array.from({ length: 22 }, () => ({
      rx: R(), sp: 0.4 + R() * 0.8, ph: R(), fuch: R() < 0.3, size: 1.5 + R() * 2.5,
    }));

    const parts = []; // dissolve confetti ("path") and sparks ("ball")

    /* ----- layout ----- */

    function buildSprite(it) {
      const s = it.size * W;
      const side = Math.ceil(s * 1.5);
      const c = document.createElement("canvas");
      c.width = c.height = Math.ceil(side * dpr);
      const g = c.getContext("2d", { willReadFrequently: true });
      g.scale(dpr, dpr);
      g.translate(side / 2, side / 2);
      g.rotate(it.rot);
      DRAW[it.kind](g, s, it.tone, it.accent, rng(it.seed));
      g.setTransform(1, 0, 0, 1, 0, 0);
      const px = g.getImageData(0, 0, c.width, c.height).data;
      const pts = [];
      for (let tries = 0; tries < 240 && pts.length < 12; tries++) {
        const x = Math.floor(R() * c.width), y = Math.floor(R() * c.height);
        if (px[(y * c.width + x) * 4 + 3] > 140) pts.push([x / dpr - side / 2, y / dpr - side / 2]);
      }
      it.sprite = c; it.side = side; it.pts = pts;
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // anchor to the skyline's street: same box and "slice" scaling as the SVG (viewBox 1600x520)
      const k = Math.max(w / 1600, h / 520);
      const sx = (x) => (w - 1600 * k) / 2 + x * k;
      W = clamp(190 * k, 150, 260);
      W = Math.min(W, h * 0.7);
      const G = W * 1.4;
      const cx = Math.min(sx(1420), w - G / 2 - 10);
      L = cx - G / 2;
      pileCX = L + W / 2;
      binW = W * 0.27; binH = W * 0.36; binCX = L + W * 1.2;
      ground = h - 34 * k; // pavement of the street scene
      mouthX = binCX; mouthY = ground - binH - W * 0.03;
      for (const it of items) {
        buildSprite(it);
        it.rx = pileCX + it.nx * W * 0.9;
        it.ry = ground - it.lift * W - it.size * W * 0.4;
      }
      if (!canAnimate()) frame(0);
    }

    /* ----- state changes ----- */

    function startClean() {
      mode = "cleaning"; cleanT = 0;
      const span = W * 1.35, x0 = L - 0.15 * W;
      for (const it of items) {
        if (it.st === "gone") continue;
        it.st = "pile";
        it.launch = Math.max(0, ((it.rx - x0) / span) * 1.25) + R() * 0.12;
        it.dur = 0.75 + R() * 0.3;
        it.spin = (R() - 0.5) * 8;
      }
      for (const p of swarm) p.suckAt = 0.2 + R() * 1.2;
    }

    function finishClean() {
      for (const it of items) it.st = "gone";
      for (const p of swarm) p.st = "dead";
      parts.length = 0;
      mode = "clean"; stainA = 0; starsA = 1;
    }

    function regrow(animated) {
      for (const it of items) { it.st = animated ? "drop" : "pile"; it.t = 0; it.delay = R() * 0.7; }
      for (const p of swarm) { p.st = "orbit"; p.fade = animated ? 0 : 1; }
      parts.length = 0;
      if (!animated) stainA = 1;
    }

    function celebrate() {
      binBump = 1;
      for (let i = 0; i < 26; i++) {
        const ang = -Math.PI * (0.2 + R() * 0.6), sp = (120 + R() * 200) * (W / 300);
        parts.push({ type: "ball", x: mouthX + (R() - 0.5) * binW * 0.6, y: mouthY, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0.8 + R() * 0.6, max: 1.4, size: 1.2 + R() * 1.8, fuch: R() < 0.5 });
      }
    }

    function dissolve(it) {
      for (const [ox, oy] of it.pts) {
        const sx = it.rx + ox, sy = it.ry + oy;
        parts.push({
          type: "path", sx, sy,
          cx: (sx + mouthX) / 2 + (R() - 0.5) * W * 0.3,
          cy: Math.min(sy, mouthY) - W * (0.15 + R() * 0.3),
          u: -R() * 0.25, dur: 0.55 + R() * 0.5, fuch: R() < 0.3, size: 1 + R() * 1.6,
        });
      }
    }

    /* ----- one animation step + draw ----- */

    function frame(dt) {
      const anim = canAnimate();
      T += dt;
      boost = Math.max(0, boost - dt * 4);
      frenzy += ((mode === "loading" ? 2.6 : 1) + boost * 1.2 - frenzy) * Math.min(1, dt * 6);
      binBump = Math.max(0, binBump - dt * 2.6);
      if (mode === "cleaning") cleanT += dt;

      // the pile glitches now and then while it is untouched
      if (mode === "idle" && anim) {
        glitch = Math.max(0, glitch - dt);
        if (T >= nextGlitch) { glitch = 0.28; nextGlitch = T + 4 + R() * 5; }
      } else glitch = 0;

      // faulty-lamp glow behind the heap
      if (mode === "clean" || mode === "cleaning") {
        auraA += ((mode === "clean" ? 0.16 + 0.03 * Math.sin(T * 1.5) : 0.2) - auraA) * Math.min(1, dt * 3);
      } else {
        if (T >= auraNext) { auraA = R() < 0.3 ? 0.02 : 0.1 + R() * 0.14; auraNext = T + (0.05 + R() * 0.6) / frenzy; }
      }
      stainA += ((mode === "cleaning" || mode === "clean" ? 0 : 1) - stainA) * Math.min(1, dt * 1.5);
      starsA += ((mode === "clean" ? 1 : 0) - starsA) * Math.min(1, dt * 1.5);

      // items
      for (const it of items) {
        if (it.st === "gone") continue;
        if (it.st === "drop") {
          it.t += dt;
          const tt = (it.t - it.delay) / 0.75;
          if (tt >= 1) it.st = "pile";
          const k = clamp(tt, 0, 1);
          it.x = it.rx; it.sc = 1; it.ex = 0;
          it.y = it.ry - (1 - bounce(k)) * (it.ry + 60);
          it.a = tt < 0 ? 0 : Math.min(1, tt * 8);
        } else if (it.st === "pile") {
          it.x = it.rx; it.y = it.ry; it.sc = 1; it.ex = 0; it.a = 1;
          if (mode === "cleaning" && cleanT >= it.launch) {
            it.st = "fly"; it.u = 0; it.fx = it.rx; it.fy = it.ry;
            dissolve(it);
          }
        }
        if (it.st === "fly") {
          it.u += dt / it.dur;
          const e = easeIO(clamp(it.u, 0, 1)), v = 1 - e;
          const cx = (it.fx + mouthX) / 2, cy = Math.min(it.fy, mouthY) - W * 0.45;
          it.x = v * v * it.fx + 2 * v * e * cx + e * e * mouthX;
          it.y = v * v * it.fy + 2 * v * e * cy + e * e * mouthY;
          it.sc = 1 - 0.75 * e; it.ex = e * it.spin;
          it.a = it.u > 0.85 ? clamp((1 - it.u) / 0.15, 0, 1) : 1;
          if (R() < 0.6) {
            parts.push({ type: "ball", x: it.x, y: it.y, vx: (R() - 0.5) * 40, vy: (R() - 0.5) * 40, life: 0.35, max: 0.35, size: 1.2, fuch: R() < 0.3 });
          }
          if (it.u >= 1) {
            it.st = "gone";
            binBump = Math.min(1.4, binBump + 0.6);
            for (let k = 0; k < 5; k++) {
              parts.push({ type: "ball", x: mouthX, y: mouthY, vx: (R() - 0.5) * 140, vy: -60 - R() * 120, life: 0.5, max: 0.5, size: 1.4, fuch: R() < 0.5 });
            }
          }
        }
      }

      // swarm around the heap
      const sc = clamp(W / 300, 0.8, 1.5);
      const repelR = 80;
      for (const p of swarm) {
        if (p.st === "dead") continue;
        if (p.st === "orbit") {
          p.fade = Math.min(1, p.fade + dt * 1.2);
          p.a += p.w * dt * frenzy * 0.7;
          if (T >= p.next) {
            p.tal = R() < 0.32 ? 0.03 : 0.35 + R() * 0.65;
            p.next = T + (0.05 + R() * 0.55) / (frenzy * (1 + boost));
          }
          p.al += (p.tal - p.al) * Math.min(1, dt * 28);
          const bx = pileCX + Math.cos(p.a) * p.rx * W + Math.sin(T * 2.3 + p.ph) * 2.5;
          const by = Math.min(ground - 4, ground - W * 0.36 + Math.sin(p.a * 1.3 + p.ph) * p.ry * W * 1.05);
          if (mx > -900) {
            const dx = bx + p.ox - mx, dy = by + p.oy - my, d2 = dx * dx + dy * dy;
            if (d2 < repelR * repelR && d2 > 0.01) {
              const d = Math.sqrt(d2), f = (1 - d / repelR) ** 2 * 3;
              p.ovx += (dx / d) * f; p.ovy += (dy / d) * f;
            }
          }
          p.ovx -= p.ox * 0.06; p.ovy -= p.oy * 0.06;
          p.ovx *= 0.88; p.ovy *= 0.88;
          p.ox += p.ovx; p.oy += p.ovy;
          p.x = bx + p.ox; p.y = by + p.oy;
          if (mode === "cleaning" && cleanT >= p.suckAt) {
            p.st = "suck"; p.sx = p.x; p.sy = p.y; p.u = 0; p.dur = 0.6 + R() * 0.5;
            p.cx = (p.sx + mouthX) / 2 + (R() - 0.5) * W * 0.4;
            p.cy = Math.min(p.sy, mouthY) - W * 0.4;
          }
        } else {
          p.u += dt / p.dur;
          const e = easeIO(clamp(p.u, 0, 1)), v = 1 - e;
          p.x = v * v * p.sx + 2 * v * e * p.cx + e * e * mouthX;
          p.y = v * v * p.sy + 2 * v * e * p.cy + e * e * mouthY;
          if (p.u >= 1) p.st = "dead";
        }
      }

      // confetti and sparks
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (p.type === "path") {
          p.u += dt / p.dur;
          if (p.u >= 1) { parts.splice(i, 1); continue; }
          const e = easeIO(clamp(p.u, 0, 1)), v = 1 - e;
          p.x = v * v * p.sx + 2 * v * e * p.cx + e * e * mouthX;
          p.y = v * v * p.sy + 2 * v * e * p.cy + e * e * mouthY;
        } else {
          p.life -= dt;
          if (p.life <= 0) { parts.splice(i, 1); continue; }
          p.vy += 380 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
        }
      }

      if (mode === "cleaning" && items.every((i) => i.st === "gone") && swarm.every((p) => p.st === "dead") && !parts.some((p) => p.type === "path")) {
        mode = "clean";
      }

      /* ----- draw ----- */
      ctx.clearRect(0, 0, w, h);

      // flickering glow behind the heap
      {
        const gr = ctx.createRadialGradient(pileCX, ground - W * 0.12, 0, pileCX, ground - W * 0.12, W * 0.65);
        gr.addColorStop(0, `rgba(${FUCH},${(auraA * 0.6 + (glitch ? 0.08 : 0)).toFixed(3)})`);
        gr.addColorStop(1, `rgba(${FUCH},0)`);
        ctx.fillStyle = gr;
        ctx.fillRect(pileCX - W, ground - W * 0.95, W * 2, W);
      }

      // ground and the stain under the heap
      {
        if (stainA > 0.01) {
          ctx.fillStyle = `rgba(${DOVE},${(0.08 * stainA).toFixed(3)})`;
          ctx.beginPath(); ctx.ellipse(pileCX, ground + 2, W * 0.62, W * 0.05, 0, 0, Math.PI * 2); ctx.fill();
        }
      }

      drawBin();

      // items
      const gl = glitch && Math.floor(T * 40) % 3 === 0 ? 0.3 : 1;
      for (const it of items) {
        if (it.st === "gone" || it.a <= 0) continue;
        ctx.save();
        ctx.globalAlpha = it.a * (it.st === "pile" ? gl : 1) * 0.88;
        ctx.translate(it.x, it.y);
        if (it.ex) ctx.rotate(it.ex);
        ctx.scale(it.sc, it.sc);
        ctx.drawImage(it.sprite, -it.side / 2, -it.side / 2, it.side, it.side);
        ctx.restore();
      }

      // scan beam: once while cleaning, repeatedly while loading
      if (anim && (mode === "loading" || (mode === "cleaning" && cleanT < 1.5))) {
        const x0 = L - 0.15 * W;
        const bx = mode === "loading" ? x0 + ((T % 1.7) / 1.7) * W * 1.35 : x0 + clamp(cleanT / 1.25, 0, 1) * W * 1.35;
        const bw = W * 0.22;
        const g = ctx.createLinearGradient(bx - bw / 2, 0, bx + bw / 2, 0);
        g.addColorStop(0, `rgba(${FUCH},0)`);
        g.addColorStop(0.5, `rgba(${FUCH},.38)`);
        g.addColorStop(1, `rgba(${FUCH},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(bx - bw / 2, ground - W * 0.75, bw, W * 0.75);
        ctx.fillStyle = `rgba(${FUCH},.7)`;
        ctx.fillRect(bx - 1, ground - W * 0.75, 2, W * 0.75);
      }

      // swarm: glow first (additive), then crisp dots and bright cores
      const live = swarm.filter((p) => p.st !== "dead");
      ctx.globalCompositeOperation = "lighter";
      for (const p of live) {
        if (!p.fuch) continue;
        const a = (p.st === "suck" ? Math.max(p.al, 0.6) * (1 - p.u ** 3) : p.al) * p.fade;
        if (a <= 0.01) continue;
        const d = p.size * sc * 7;
        ctx.globalAlpha = a * 0.9;
        ctx.drawImage(glowF, p.x - d / 2, p.y - d / 2, d, d);
      }
      ctx.globalCompositeOperation = "source-over";
      for (const p of live) {
        const a = (p.st === "suck" ? Math.max(p.al, 0.6) * (1 - p.u ** 3) : p.al) * p.fade;
        if (a <= 0.01) continue;
        const sz = p.size * sc * (p.fuch ? 1.5 : 1.3);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.fuch ? `rgb(${FUCH})` : "#e4e0d9";
        ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
      }

      // confetti and sparks
      for (const p of parts) {
        if (p.type === "path" && p.u < 0) continue;
        const a = p.type === "path" ? 1 - p.u ** 3 : clamp(p.life / p.max, 0, 1);
        const sz = p.size * sc * 1.3;
        ctx.globalAlpha = a;
        ctx.fillStyle = p.fuch ? `rgb(${FUCH})` : "#e4e0d9";
        ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
      }

      // twinkles left on the clean street
      if (starsA > 0.01) {
        for (const s of stars) {
          const rise = (T * 0.06 * s.sp + s.ph) % 1;
          const x = pileCX + (s.rx - 0.5) * W * 1.15;
          const y = ground - W * 0.04 - rise * W * 0.55;
          const tw = Math.max(0, Math.sin(T * s.sp * 3 + s.ph * 20));
          const a = starsA * (anim ? tw : 0.6) * (1 - rise * 0.6);
          if (a <= 0.02) continue;
          const l = s.size * sc * 2.2;
          ctx.globalAlpha = a;
          ctx.strokeStyle = s.fuch ? `rgb(${FUCH})` : "#e4e0d9";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x - l, y); ctx.lineTo(x + l, y);
          ctx.moveTo(x, y - l); ctx.lineTo(x, y + l);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    function drawBin() {
      const bw = binW, bh = binH, top = ground - bh, bx = binCX;
      const bump = Math.min(1, binBump);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bx - bw * 0.5, top); ctx.lineTo(bx + bw * 0.5, top);
      ctx.lineTo(bx + bw * 0.42, ground); ctx.lineTo(bx - bw * 0.42, ground);
      ctx.closePath();
      ctx.fillStyle = "rgba(42,29,22,.92)"; ctx.fill();
      ctx.strokeStyle = `rgba(${DOVE},.55)`; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = `rgba(${DOVE},.22)`; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = -2; i <= 2; i++) {
        ctx.moveTo(bx + i * bw * 0.18, top + bh * 0.22);
        ctx.lineTo(bx + i * bw * 0.15, ground - bh * 0.08);
      }
      ctx.stroke();
      ctx.fillStyle = `rgba(${FUCH},${(0.55 + bump * 0.4).toFixed(2)})`;
      ctx.fillRect(bx - bw * 0.47, top + bh * 0.08, bw * 0.94, bh * 0.07);
      // lid, hinged on the left, pops up when something lands
      ctx.translate(bx - bw * 0.55, top);
      ctx.rotate(-bump * 0.28);
      ctx.fillStyle = `rgba(${DOVE},.78)`;
      ctx.fillRect(0, -bh * 0.1, bw * 1.1, bh * 0.1);
      ctx.fillRect(bw * 0.45, -bh * 0.16, bw * 0.2, bh * 0.06);
      ctx.restore();
    }

    /* ----- loop and events ----- */

    function loop(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      frame(dt);
      raf = requestAnimationFrame(loop);
    }
    function start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    function kick() {
      if (canAnimate()) start();
      else { if (mode === "cleaning") finishClean(); frame(0); }
    }

    const onMode = (e) => {
      if (e.detail === "loading") {
        if (mode === "clean" || mode === "cleaning" || items.some((i) => i.st === "gone")) regrow(canAnimate());
        mode = "loading";
        kick();
      } else if (mode === "loading") {
        mode = "idle";
        kick();
      }
    };
    const onDone = () => {
      if (mode === "cleaning") return;
      if (mode === "clean") celebrate(); else startClean();
      kick();
    };
    const onPulse = () => { boost = 1; };
    const onMotion = () => {
      if (canAnimate()) start();
      else { stop(); if (mode === "cleaning") finishClean(); frame(0); }
    };
    const onMove = (e) => {
      const r = canvas.getBoundingClientRect();
      mx = e.clientX - r.left; my = e.clientY - r.top;
    };
    const onOut = (e) => { if (!e.relatedTarget) { mx = -999; my = -999; } };

    window.addEventListener("abhijog:mode", onMode);
    window.addEventListener("abhijog:done", onDone);
    window.addEventListener("abhijog:pulse", onPulse);
    window.addEventListener("abhijog:motion", onMotion);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerout", onOut);
    window.addEventListener("resize", resize);
    resize();
    if (canAnimate()) start();

    return () => {
      stop();
      window.removeEventListener("abhijog:mode", onMode);
      window.removeEventListener("abhijog:done", onDone);
      window.removeEventListener("abhijog:pulse", onPulse);
      window.removeEventListener("abhijog:motion", onMotion);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerout", onOut);
      window.removeEventListener("resize", resize);
    };
  }, []);

  // keep the engine in step with the "Animation on/off" button
  useEffect(() => {
    stillRef.current = still;
    window.dispatchEvent(new CustomEvent("abhijog:motion"));
  }, [still]);

  return <canvas ref={canvasRef} className="garbage" aria-hidden="true" />;
}
