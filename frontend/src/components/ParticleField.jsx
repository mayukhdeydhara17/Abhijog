import { useEffect, useRef } from "react";
import { fx } from "../fx.js";
import { buildLandmarks } from "../landmarks.js";

const DOVE = "#c9c5bf";
const FUCHSIA = "#ff2d95";
const ease = (x) => x * x * (3 - 2 * x);

// A small soft-edged dot, drawn once and stamped for every particle.
function makeSprite(rgb) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${rgb},1)`);
  gr.addColorStop(0.25, `rgba(${rgb},0.55)`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return c;
}

/**
 * Full-screen 3D particle field on a 2D canvas (no extra dependencies).
 * The particles form Kolkata landmarks (Victoria Memorial, Biswa Bangla Gate,
 * Howrah Bridge) and morph from one to the next.
 *  - Three looks rotate on their own: soft glow, crisp bright dots, light trails.
 *  - Idle: slow 3D sway; scrolling and moving the cursor turn the model.
 *  - Cursor: particles scatter away from the pointer and spring back.
 *  - Typing: the model breathes slightly.
 *  - Loading: the model spins and flicks through the landmarks.
 *  - Result ready: particles burst outward, then re-form.
 */
export default function ParticleField({ still }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("abhijog:motion", { detail: !still }));
  }, [still]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let animate = !reduce && !still;

    const N = window.innerWidth < 700 ? 1400 : 2800;
    const shapes = buildLandmarks(N);
    const from = new Float32Array(shapes[0]);
    let to = shapes[0];
    let curShape = 0, m = 1, mdur = 1.6, lastSwitch = performance.now();

    const seed = new Float32Array(N * 3);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random() * 2 - 1;
    const disp = new Float32Array(N * 3);   // scatter displacement from home
    const vel = new Float32Array(N * 3);
    const world = new Float32Array(N * 3);  // last world position (for bursts)
    const px = new Float32Array(N);
    const py = new Float32Array(N);
    const pa = new Float32Array(N);
    const ps = new Float32Array(N);
    const isF = new Uint8Array(N);
    for (let i = 0; i < N; i++) isF[i] = Math.random() < 0.1 ? 1 : 0; // 10% fuchsia

    const lx = new Float32Array(N);         // previous screen position (trails)
    const ly = new Float32Array(N);
    const sprD = makeSprite("228,224,217");
    const sprF = makeSprite("255,45,149");
    let styleIdx = 0;                       // 0 glow, 1 crisp, 2 trails

    let w = 0, h = 0, cx = 0, cy = 0, R = 0;
    let yaw = 0.5, pitch = 0.14;
    let mx = -999, my = -999;
    let raf = 0, last = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const wide = w > 900;
      cx = wide ? w * 0.74 : w * 0.5;
      cy = wide ? h * 0.46 : h * 0.3;
      R = wide ? Math.min(w * 0.27, h * 0.56) : Math.min(w * 0.46, h * 0.3);
      canvas.style.opacity = wide ? "1" : "0.6";
      if (!animate) frame(0);
    }

    // Start morphing toward fx.shape if it changed.
    function syncShape(dur) {
      if (fx.shape === curShape) return;
      const e = ease(m);
      for (let k = 0; k < from.length; k++) from[k] += (to[k] - from[k]) * e;
      to = shapes[fx.shape];
      curShape = fx.shape;
      m = 0;
      mdur = dur;
      styleIdx = (styleIdx + 1) % 3;
      lastSwitch = performance.now();
      window.dispatchEvent(new CustomEvent("abhijog:shape", { detail: curShape }));
    }

    function frame(dt) {
      const k = Math.min(dt * 60, 2); // frame-rate independent physics step
      const loading = fx.mode === "loading";
      const now = performance.now();

      if (animate) {
        if (loading) {
          if (now - lastSwitch > 1100) fx.shape = (fx.shape + 1) % shapes.length;
        } else if (now - lastSwitch > 10000) {
          fx.shape = (fx.shape + 1) % shapes.length;
        }
      }
      syncShape(loading ? 0.9 : 1.6);
      m = animate ? Math.min(1, m + dt / mdur) : 1;
      const e = ease(m);
      const lift = Math.sin(m * Math.PI) * 0.2; // particles fan out mid-morph

      fx.pulse = Math.max(0, fx.pulse - dt * 2.4);

      if (loading) {
        yaw += dt * 3.2;
      } else {
        const yawT = Math.sin(now / 1000 * 0.3) * 0.9 + window.scrollY * 0.004 + (mx > -900 ? (mx / w - 0.5) * 0.5 : 0);
        let d = yawT - yaw;
        d = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        yaw += d * Math.min(1, dt * 2.5);
      }
      const pitchT = 0.14 + (my > -900 ? (my / h - 0.5) * 0.35 : 0);
      pitch += (pitchT - pitch) * Math.min(1, dt * 3);

      const cyw = Math.cos(yaw), syw = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const Rs = R * (1 + 0.04 * fx.pulse);
      const F = R * 3.2;
      const repelR = 110;

      if (fx.burst) {
        const power = 8 * (R / 300);
        for (let i = 0; i < N; i++) {
          const i3 = i * 3;
          const wx = world[i3], wy = world[i3 + 1], wz = world[i3 + 2];
          const len = Math.hypot(wx, wy, wz) || 1;
          const sp2 = power * (1 + Math.random() * 1.8);
          vel[i3] += (wx / len) * sp2;
          vel[i3 + 1] += (wy / len) * sp2;
          vel[i3 + 2] += (wz / len) * sp2;
        }
        fx.burst = 0;
      }

      const damp = Math.pow(0.9, k);
      for (let i = 0; i < N; i++) {
        const i3 = i * 3;
        const x = (from[i3] + (to[i3] - from[i3]) * e + seed[i3] * lift) * Rs;
        const y = (from[i3 + 1] + (to[i3 + 1] - from[i3 + 1]) * e + seed[i3 + 1] * lift) * Rs;
        const z = (from[i3 + 2] + (to[i3 + 2] - from[i3 + 2]) * e + seed[i3 + 2] * lift) * Rs;

        const x1 = x * cyw + z * syw;
        const z1 = -x * syw + z * cyw;
        const y2 = y * cp + z1 * sp;
        const z2 = -y * sp + z1 * cp;

        // cursor scatter (uses last frame's screen position)
        if (mx > -900) {
          const dx = px[i] - mx, dy = py[i] - my;
          const d2 = dx * dx + dy * dy;
          if (d2 < repelR * repelR && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const f = (1 - d / repelR) ** 2 * 2.6 * k;
            vel[i3] += (dx / d) * f;
            vel[i3 + 1] += (dy / d) * f;
            vel[i3 + 2] += (Math.random() - 0.5) * f;
          }
        }
        // spring back home
        vel[i3] -= disp[i3] * 0.04 * k;
        vel[i3 + 1] -= disp[i3 + 1] * 0.04 * k;
        vel[i3 + 2] -= disp[i3 + 2] * 0.04 * k;
        vel[i3] *= damp; vel[i3 + 1] *= damp; vel[i3 + 2] *= damp;
        disp[i3] += vel[i3] * k;
        disp[i3 + 1] += vel[i3 + 1] * k;
        disp[i3 + 2] += vel[i3 + 2] * k;

        const X = x1 + disp[i3], Y = y2 + disp[i3 + 1], Z = z2 + disp[i3 + 2];
        world[i3] = X; world[i3 + 1] = Y; world[i3 + 2] = Z;

        const s = F / (F - Z);
        lx[i] = px[i]; ly[i] = py[i];
        px[i] = cx + X * s;
        py[i] = cy + Y * s;
        const dn = Math.min(1, Math.max(0, (Z + R) / (2 * R)));
        pa[i] = 0.35 + 0.65 * dn;
        ps[i] = (1.1 + 1.7 * dn) * s;
      }

      ctx.clearRect(0, 0, w, h);
      const style = loading ? 2 : styleIdx;

      if (style === 0) {
        // soft glow: additive halos, dense areas burn brighter
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < N; i++) {
          const f = isF[i];
          ctx.globalAlpha = f ? Math.max(0.65, pa[i]) : pa[i] * 0.85;
          const d = ps[i] * (f ? 6 : 4.2);
          ctx.drawImage(f ? sprF : sprD, px[i] - d / 2, py[i] - d / 2, d, d);
        }
        ctx.globalCompositeOperation = "source-over";
      } else if (style === 1) {
        // crisp bright dots, fuchsia ones with a small halo
        ctx.fillStyle = DOVE;
        for (let i = 0; i < N; i++) {
          if (isF[i]) continue;
          ctx.globalAlpha = Math.max(0.5, pa[i]);
          const sz = ps[i] * 1.5;
          ctx.fillRect(px[i] - sz / 2, py[i] - sz / 2, sz, sz);
        }
        for (let i = 0; i < N; i++) {
          if (!isF[i]) continue;
          ctx.globalAlpha = 0.45;
          const d = ps[i] * 7;
          ctx.drawImage(sprF, px[i] - d / 2, py[i] - d / 2, d, d);
          ctx.globalAlpha = 1;
          ctx.fillStyle = FUCHSIA;
          ctx.beginPath();
          ctx.arc(px[i], py[i], ps[i] * 1.25, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // light trails: each particle leaves a short streak along its motion
        ctx.lineCap = "round";
        const reach = loading ? 3 : 12;
        for (let pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = pass ? FUCHSIA : DOVE;
          for (let i = 0; i < N; i++) {
            if (isF[i] !== pass) continue;
            const vx = Math.max(-40, Math.min(40, (px[i] - lx[i]) * reach));
            const vy = Math.max(-40, Math.min(40, (py[i] - ly[i]) * reach));
            ctx.globalAlpha = pass ? Math.max(0.7, pa[i]) : Math.max(0.45, pa[i]);
            ctx.lineWidth = ps[i] * (pass ? 1.4 : 1.1);
            ctx.beginPath();
            ctx.moveTo(px[i] - vx, py[i] - vy);
            ctx.lineTo(px[i], py[i] + 0.01);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    function loop(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      frame(dt);
      raf = requestAnimationFrame(loop);
    }
    function start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }
    function stop() { cancelAnimationFrame(raf); raf = 0; }

    const onMove = (e) => { mx = e.clientX; my = e.clientY; };
    const onOut = (e) => { if (!e.relatedTarget) { mx = -999; my = -999; } };
    const onScroll = () => { if (!animate) frame(0); };
    const onMotion = (e) => {
      animate = !reduce && e.detail;
      if (animate) start(); else { stop(); frame(0); }
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerout", onOut);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("abhijog:motion", onMotion);
    resize();
    if (animate) start();

    return () => {
      stop();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerout", onOut);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("abhijog:motion", onMotion);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={canvasRef} className="field" aria-hidden="true" />;
}
