import { useEffect } from "react";
import { useRef } from "react";

/* ---------- geometry built once ---------- */

function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// plain city blocks behind the landmarks
const BLOCKS = (() => {
  const r = rng(7), out = [];
  for (let x = -40; x < 1640; ) {
    const w = 28 + r() * 44;
    out.push({ x, w, h: 34 + r() * 86 });
    x += w + r() * 6;
  }
  return out;
})();

const q = (p0, p1, p2, t) => {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
};

// Howrah Bridge truss: curved top chord with hanging verticals and diagonals
const ARMS = [
  [[0, 148], [120, 70], [246, 6]],
  [[246, 6], [380, 80], [514, 6]],
  [[514, 6], [640, 70], [760, 148]],
];
const TRUSS = (() => {
  const d = [];
  ARMS.forEach(([a, b, c], ai) => {
    const n = ai === 1 ? 9 : 8;
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const p = q(a, b, c, i / n);
      d.push(`M${p[0].toFixed(1)} ${p[1].toFixed(1)}V148`);
      if (prev) {
        d.push(
          i % 2
            ? `M${prev[0].toFixed(1)} ${prev[1].toFixed(1)}L${p[0].toFixed(1)} 148`
            : `M${prev[0].toFixed(1)} 148L${p[0].toFixed(1)} ${p[1].toFixed(1)}`
        );
      }
      prev = p;
    }
  });
  return d.join("");
})();
const TOWER = (cx) =>
  `M${cx - 14} 152L${cx - 3} -2M${cx + 14} 152L${cx + 3} -2` +
  [30, 75, 115].map((y) => `M${cx - 9} ${y}L${cx + 9} ${y + 40}M${cx + 9} ${y}L${cx - 9} ${y + 40}`).join("");

const LAMPS = [110, 540, 940, 1175]; // the third one is the faulty lamp

/* ---------- component ---------- */

/**
 * Kolkata street scene behind the page: layered skyline (Victoria Memorial,
 * Howrah Bridge, Biswa Bangla Gate) that shifts with the cursor, a tram on
 * the street, and streetlamps tied to the app:
 *  - idle: one lamp is faulty and flickers
 *  - typing: lamps brighten for a moment
 *  - loading: a fuchsia scan sweeps the skyline and every lamp flickers
 *  - result ready: all lamps, including the faulty one, light up steady
 */
export default function SkylineScene({ still }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    let tDone, tBump;
    const onMode = (e) => {
      if (e.detail === "loading") { clearTimeout(tDone); el.dataset.state = "loading"; }
      else if (el.dataset.state === "loading") el.dataset.state = "idle";
    };
    const onDone = () => {
      clearTimeout(tDone);
      el.dataset.state = "done";
      tDone = setTimeout(() => { el.dataset.state = "idle"; }, 4500);
    };
    const onPulse = () => {
      el.classList.add("bump");
      clearTimeout(tBump);
      tBump = setTimeout(() => el.classList.remove("bump"), 240);
    };
    const onMove = (e) => el.style.setProperty("--px", ((e.clientX / window.innerWidth) - 0.5) * 2);
    const onScroll = () => el.style.setProperty("--sy", Math.min(1, window.scrollY / 900));
    window.addEventListener("abhijog:mode", onMode);
    window.addEventListener("abhijog:done", onDone);
    window.addEventListener("abhijog:pulse", onPulse);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(tDone); clearTimeout(tBump);
      window.removeEventListener("abhijog:mode", onMode);
      window.removeEventListener("abhijog:done", onDone);
      window.removeEventListener("abhijog:pulse", onPulse);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div className="scene" ref={ref} data-state="idle" data-still={still ? "on" : undefined} aria-hidden="true">
      <svg viewBox="0 0 1600 520" preserveAspectRatio="xMidYMax slice">
        <defs>
          <radialGradient id="lampGlow">
            <stop offset="0" stopColor="#ff2d95" stopOpacity=".85" />
            <stop offset=".35" stopColor="#ff2d95" stopOpacity=".28" />
            <stop offset="1" stopColor="#ff2d95" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff2d95" stopOpacity=".32" />
            <stop offset="1" stopColor="#ff2d95" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="scan" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ff2d95" stopOpacity="0" />
            <stop offset=".5" stopColor="#ff2d95" stopOpacity=".3" />
            <stop offset="1" stopColor="#ff2d95" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="haze" cx=".5" cy="1" r=".7">
            <stop offset="0" stopColor="#ff2d95" stopOpacity=".13" />
            <stop offset="1" stopColor="#ff2d95" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect x="-100" y="0" width="1800" height="520" fill="url(#haze)" />

        {/* far layer: moon, city blocks, Victoria Memorial, Biswa Bangla Gate */}
        <g className="lay far">
          <circle className="sil moon" cx="1010" cy="210" r="64" />
          <g className="sil blocks">
            {BLOCKS.map((b, i) => <rect key={i} x={b.x} y={458 - b.h} width={b.w} height={b.h} />)}
          </g>
          <g className="sil landmark" transform="translate(60 293)">
            <rect x="0" y="150" width="400" height="15" />
            <rect x="60" y="95" width="280" height="55" />
            <rect x="0" y="122" width="70" height="28" />
            <rect x="330" y="122" width="70" height="28" />
            <path d="M12 122A23 20 0 0 1 58 122Z" />
            <path d="M342 122A23 20 0 0 1 388 122Z" />
            <rect x="72" y="74" width="20" height="21" />
            <rect x="308" y="74" width="20" height="21" />
            <path d="M70 74A12 12 0 0 1 94 74Z" />
            <path d="M306 74A12 12 0 0 1 330 74Z" />
            <rect x="160" y="62" width="80" height="33" />
            <path d="M160 62A40 44 0 0 1 240 62Z" />
            <rect x="196" y="6" width="8" height="12" />
            <path d="M200 -8L204 6H196Z" />
            <path className="cut" d="M130 100V150M158 100V150M186 100V150M214 100V150M242 100V150M270 100V150" />
          </g>
          <g className="sil landmark" transform="translate(1190 253)">
            <path d="M0 205L6 70H40L46 205Z" />
            <path d="M314 205L320 70H354L360 205Z" />
            <path d="M6 78Q180 -70 354 78V104Q180 -22 6 104Z" />
            <path className="ln" d="M46 112Q180 22 314 112M46 138Q180 52 314 138" />
            <path className="cut" d="M6 91Q180 -46 354 91" />
          </g>
          <rect className="scanbeam" x="-240" y="120" width="240" height="360" fill="url(#scan)" />
        </g>

        {/* mid layer: Howrah Bridge */}
        <g className="lay mid">
          <g className="bridge" transform="translate(430 258)">
            <rect className="sil" x="0" y="148" width="760" height="6" />
            <path className="ln chord" d={ARMS.map(([a, b, c]) => `M${a[0]} ${a[1]}Q${b[0]} ${b[1]} ${c[0]} ${c[1]}`).join("")} />
            <path className="ln truss" d={TRUSS} />
            <path className="ln tower" d={TOWER(246) + TOWER(514)} />
            <rect className="sil" x="224" y="152" width="44" height="55" />
            <rect className="sil" x="492" y="152" width="44" height="55" />
          </g>
        </g>

        {/* near layer: street, lamps, overhead wire, tram */}
        <g className="lay near">
          <rect className="ground" x="-200" y="470" width="2000" height="80" />
          <path className="ln roadline" d="M-200 500H1800" />
          <path className="ln wire" d="M-200 372H1800" />
          <g className="lamps">
            {LAMPS.map((x, i) => (
              <g key={x} className={"lamp" + (i === 2 ? " faulty" : "")} transform={`translate(${x} 470)`}>
                <path className="beam" d="M20 -184L-70 0H130L40 -184Z" fill="url(#cone)" />
                <circle className="halo" cx="30" cy="-182" r="84" fill="url(#lampGlow)" />
                <rect className="sil pole" x="-3" y="-170" width="6" height="170" />
                <path className="ln arm" d="M0 -170Q0 -190 28 -190" />
                <ellipse className="head" cx="30" cy="-187" rx="14" ry="5" />
              </g>
            ))}
          </g>
          <g transform="translate(0 470)">
            <g className="tram">
              <path className="ln pole-t" d="M180 -52L196 -98L214 -98" />
              <path className="sil" d="M0 -6V-48Q0 -56 8 -56H252Q260 -56 260 -48V-6Z" />
              <rect className="cut" x="14" y="-46" width="28" height="20" rx="2" />
              <rect className="cut" x="54" y="-46" width="28" height="20" rx="2" />
              <rect className="cut" x="94" y="-46" width="28" height="20" rx="2" />
              <rect className="cut" x="134" y="-46" width="28" height="20" rx="2" />
              <rect className="cut" x="174" y="-46" width="28" height="20" rx="2" />
              <rect className="cut" x="214" y="-46" width="28" height="20" rx="2" />
              <rect className="board" x="238" y="-52" width="18" height="6" rx="1" />
              <circle className="sil" cx="40" cy="-2" r="7" />
              <circle className="sil" cx="220" cy="-2" r="7" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
