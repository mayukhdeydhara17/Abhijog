// Procedural point-cloud models of three Kolkata landmarks.
// Each model is built from simple primitives (boxes, cylinders, domes, lines,
// curves), sampled into exactly N points so particles can morph one-to-one
// from any landmark to any other.

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

export const NAMES = [
  { bn: "ভিক্টোরিয়া মেমোরিয়াল", en: "Victoria Memorial" },
  { bn: "বিশ্ব বাংলা গেট", en: "Biswa Bangla Gate" },
  { bn: "হাওড়া ব্রিজ", en: "Howrah Bridge" },
];

function builder() {
  const prims = [];
  const add = (w, f) => prims.push({ w, f });
  const J = 0.004;
  return {
    prims,
    // surface of a box (centre, half-extents)
    box(cx, cy, cz, hx, hy, hz, k = 1) {
      const ax = 8 * hy * hz, ay = 8 * hx * hz, az = 8 * hx * hy, tot = ax + ay + az;
      add(tot * k, () => {
        const r = Math.random() * tot, s = Math.random() < 0.5 ? -1 : 1;
        if (r < ax) return [cx + s * hx, cy + rnd(-hy, hy), cz + rnd(-hz, hz)];
        if (r < ax + ay) return [cx + rnd(-hx, hx), cy + s * hy, cz + rnd(-hz, hz)];
        return [cx + rnd(-hx, hx), cy + rnd(-hy, hy), cz + s * hz];
      });
    },
    // side of a vertical cylinder starting at y0
    cyl(cx, y0, cz, r, h, k = 1) {
      add(TAU * r * h * k, () => {
        const t = rnd(0, TAU);
        return [cx + Math.cos(t) * r, y0 + rnd(0, h), cz + Math.sin(t) * r];
      });
    },
    // upper hemisphere (sy stretches it vertically)
    dome(cx, y0, cz, r, k = 1, sy = 1) {
      add(TAU * r * r * k, () => {
        const u = Math.random(), t = rnd(0, TAU), q = Math.sqrt(1 - u * u);
        return [cx + Math.cos(t) * r * q, y0 + u * r * sy, cz + Math.sin(t) * r * q];
      });
    },
    cone(cx, y0, cz, r, h, k = 1) {
      add(Math.PI * r * Math.hypot(r, h) * k, () => {
        const u = 1 - Math.sqrt(Math.random()), t = rnd(0, TAU), rr = r * (1 - u);
        return [cx + Math.cos(t) * rr, y0 + u * h, cz + Math.sin(t) * rr];
      });
    },
    line(a, b, k = 1) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      add(len * k, () => {
        const t = Math.random();
        return [
          a[0] + (b[0] - a[0]) * t + rnd(-J, J),
          a[1] + (b[1] - a[1]) * t + rnd(-J, J),
          a[2] + (b[2] - a[2]) * t + rnd(-J, J),
        ];
      });
    },
    curve(fn, t0, t1, k = 1, steps = 40) {
      let len = 0, prev = fn(t0);
      for (let i = 1; i <= steps; i++) {
        const p = fn(t0 + ((t1 - t0) * i) / steps);
        len += Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
        prev = p;
      }
      add(len * k, () => {
        const p = fn(rnd(t0, t1));
        return [p[0] + rnd(-J, J), p[1] + rnd(-J, J), p[2] + rnd(-J, J)];
      });
    },
  };
}

/* Victoria Memorial: white marble hall, big central dome, four corner
   chhatris, wing domes and columned porticos front and back. */
function victoria(b) {
  b.box(0, 0.04, 0, 1.0, 0.04, 0.62, 0.5);                       // plinth
  b.box(0, 0.265, 0, 0.62, 0.185, 0.42, 1.2);                    // main hall
  for (const s of [-1, 1]) {
    b.box(s * 0.8, 0.19, 0, 0.18, 0.11, 0.34, 1);                // wings
    b.dome(s * 0.8, 0.30, 0, 0.13, 3);                           // wing domes
  }
  b.cyl(0, 0.45, 0, 0.26, 0.17, 5);                              // drum
  b.dome(0, 0.62, 0, 0.26, 7, 1.05);                             // central dome
  b.cyl(0, 0.9, 0, 0.045, 0.1, 4);                               // lantern
  b.cone(0, 1.0, 0, 0.035, 0.14, 5);                             // spire
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.cyl(sx * 0.52, 0.45, sz * 0.34, 0.07, 0.12, 3);            // chhatri
    b.dome(sx * 0.52, 0.57, sz * 0.34, 0.09, 6);
  }
  for (const sz of [-1, 1]) {                                     // porticos
    for (let i = 0; i < 6; i++) b.cyl(-0.3 + i * 0.12, 0.08, sz * 0.52, 0.028, 0.36, 2.5);
    b.box(0, 0.455, sz * 0.5, 0.36, 0.025, 0.1, 1.2);
    b.line([-0.36, 0.48, sz * 0.6], [0, 0.6, sz * 0.6], 2);      // pediment
    b.line([0, 0.6, sz * 0.6], [0.36, 0.48, sz * 0.6], 2);
  }
}

/* Biswa Bangla Gate: two tapering pylons carrying a ribbed canopy arch,
   with swept side wings and a roadway underneath. */
function biswa(b) {
  const hw = 0.62;
  const sq = (x) => Math.sqrt(Math.max(0, 1 - (x / hw) ** 2));
  for (const s of [-1, 1]) {
    b.box(s * hw, 0.15, 0, 0.13, 0.15, 0.22, 5);
    b.box(s * hw, 0.45, 0, 0.10, 0.15, 0.18, 5);
    b.box(s * hw, 0.72, 0, 0.075, 0.13, 0.14, 5);
    for (const z of [-0.2, 0, 0.2]) {                              // swept wings
      b.curve((t) => [s * (hw + 0.14 + t * 0.34), 0.62 - 0.52 * Math.pow(t, 1.5), z], 0, 1, 2);
    }
  }
  const ribs = 9;
  for (let i = 0; i < ribs; i++) {                                 // canopy ribs
    const z = -0.3 + (0.6 * i) / (ribs - 1);
    const sc = 1 - 0.2 * (z / 0.3) ** 2;
    b.curve((t) => {
      const a = Math.PI * t;
      return [-hw * Math.cos(a), 0.85 + 0.36 * sc * Math.sin(a), z];
    }, 0, 1, 1.4, 50);
  }
  for (const xf of [-0.45, -0.22, 0, 0.22, 0.45]) {                // cross ties
    b.curve((z) => [xf, 0.85 + 0.36 * sq(xf) * (1 - 0.2 * (z / 0.3) ** 2), z], -0.3, 0.3, 1.5);
  }
  for (const z of [-0.22, 0.22]) {                                 // inner opening
    b.curve((t) => [-0.5 * Math.cos(Math.PI * t), 0.5 + 0.3 * Math.sin(Math.PI * t), z], 0, 1, 2, 40);
  }
  b.box(0, 0.01, 0, 1.0, 0.01, 0.26, 0.5);                         // road
}

/* Howrah Bridge: cantilever truss. Two towers, curved top chord, hanging
   verticals and diagonals, deck, and piers. */
function howrah(b) {
  const deckY = 0.08, tx = 0.36, zT = 0.12, end = 0.98, peak = 0.8;
  const topY = (x) => {
    const ax = Math.abs(x);
    if (ax <= tx) return peak - 0.3 * (1 - (ax / tx) ** 2);       // suspended span sags
    const u = Math.max(0, (end - ax) / (end - tx));
    return deckY + (peak - deckY) * Math.pow(u, 1.35);            // anchor arms slope down
  };
  for (const z of [-zT, zT]) {
    b.curve((t) => { const x = -end + 2 * end * t; return [x, topY(x), z]; }, 0, 1, 3, 90);
    b.line([-end, deckY, z], [end, deckY, z], 2);
    const n = 28, step = (2 * end) / n;
    for (let i = 0; i <= n; i++) {
      const x = -end + i * step;
      b.line([x, deckY, z], [x, topY(x), z], 0.7);
      if (i < n) {
        const x2 = x + step;
        if (i % 2 === 0) b.line([x, deckY, z], [x2, topY(x2), z], 0.5);
        else b.line([x, topY(x), z], [x2, deckY, z], 0.5);
      }
    }
    for (const s of [-1, 1]) {                                     // tower legs + X braces
      const xl0 = s * (tx - 0.06), xr0 = s * (tx + 0.06), xl1 = s * (tx - 0.03), xr1 = s * (tx + 0.03);
      b.line([xl0, deckY, z], [xl1, peak + 0.04, z], 2);
      b.line([xr0, deckY, z], [xr1, peak + 0.04, z], 2);
      for (const [y0, y1] of [[0.08, 0.3], [0.3, 0.52], [0.52, 0.74]]) {
        b.line([xl0, y0, z], [xr0, y1, z], 1.2);
        b.line([xr0, y0, z], [xl0, y1, z], 1.2);
      }
    }
  }
  for (const s of [-1, 1]) {                                       // portal braces + piers
    for (const y of [0.82, 0.56, 0.3]) b.line([s * tx, y, -zT], [s * tx, y, zT], 2);
    b.box(s * tx, -0.1, 0, 0.12, 0.18, 0.2, 1.5);
  }
  b.box(0, deckY - 0.01, 0, end, 0.01, 0.2, 0.8);                  // deck
  for (let x = -0.91; x <= 0.92; x += 0.14) b.line([x, deckY, -0.2], [x, deckY, 0.2], 0.6);
}

function sample(def, N) {
  const b = builder();
  def(b);
  const W = b.prims.reduce((s, p) => s + p.w, 0);
  const counts = b.prims.map((p) => Math.floor((N * p.w) / W));
  let left = N - counts.reduce((s, c) => s + c, 0);
  while (left-- > 0) counts[Math.floor(Math.random() * counts.length)]++;
  const pts = [];
  b.prims.forEach((p, i) => { for (let c = 0; c < counts[i]; c++) pts.push(p.f()); });
  return pts;
}

// Centre, scale to the same width, flip y for the canvas, and order bottom to
// top so a morph moves each particle to a similar height in the next shape.
function finish(pts) {
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const p of pts) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); }
  const c = [0, 1, 2].map((k) => (mn[k] + mx[k]) / 2);
  const sc = 2 / (mx[0] - mn[0]);
  const keyed = pts.map((p) => ({ p, key: p[1] + rnd(-0.04, 0.04) }));
  keyed.sort((a, b) => a.key - b.key);
  const out = new Float32Array(pts.length * 3);
  keyed.forEach(({ p }, i) => {
    out[i * 3] = (p[0] - c[0]) * sc;
    out[i * 3 + 1] = -(p[1] - c[1]) * sc;
    out[i * 3 + 2] = (p[2] - c[2]) * sc;
  });
  return out;
}

export function buildLandmarks(N) {
  return [victoria, biswa, howrah].map((def) => finish(sample(def, N)));
}
