/* Lenis scrolling, anime.js, GSAP and React Bits-style effects */
import { useEffect, useRef } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { animate, stagger } from "animejs";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./anim.css";

gsap.registerPlugin(ScrollTrigger);

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const SPOT = ".input, .tile, .plate, .citem, .tidbox, .card";
let lenis = null;

export function scrollToEl(el, still) {
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { duration: 1.2 });
  else el.scrollIntoView({ behavior: still || reduced() ? "auto" : "smooth" });
}

function spark(x, y) {
  const dots = Array.from({ length: 8 }, () => {
    const d = document.createElement("span");
    d.className = "fx-spark";
    d.style.left = `${x}px`;
    d.style.top = `${y}px`;
    document.body.appendChild(d);
    return d;
  });
  animate(dots, {
    x: (_, i) => Math.cos((i * Math.PI) / 4) * 28,
    y: (_, i) => Math.sin((i * Math.PI) / 4) * 28,
    opacity: [1, 0], duration: 500, ease: "outQuad",
    onComplete: () => dots.forEach((d) => d.remove()),
  });
}

/* still comes from the "Animation on/off" button */
export function useMotion(still) {
  useEffect(() => {
    if (still || reduced()) return;
    lenis = new Lenis({ autoRaf: true, lerp: 0.09, allowNestedScroll: true });
    const bar = document.createElement("div");
    bar.className = "fx-progress";
    document.body.appendChild(bar);
    lenis.on("scroll", ({ progress }) => { bar.style.transform = `scaleX(${progress || 0})`; });
    lenis.on("scroll", ScrollTrigger.update);

    const ctx = gsap.context(() => {
      gsap.to(".masthead", { y: -40, opacity: 0.25, ease: "none", scrollTrigger: { start: 0, end: 420, scrub: true } });
    });
    const resize = new ResizeObserver(() => ScrollTrigger.refresh());
    resize.observe(document.body);

    const items = document.querySelectorAll(".tile, .chip");
    const restore = () => items.forEach((el) => { el.style.opacity = el.style.transform = el.style.transition = ""; });
    items.forEach((el) => { el.style.transition = "none"; });
    const intro = items.length
      ? animate(items, { opacity: [0, 1], translateY: [24, 0], delay: stagger(60, { start: 300 }), duration: 700, ease: "outExpo", onComplete: restore })
      : null;

    let magnet = null;
    const release = () => { if (magnet) magnet.style.translate = ""; magnet = null; };
    const move = (e) => {
      if (e.pointerType !== "mouse") return;
      const card = e.target.closest?.(SPOT);
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      }
      const m = e.target.closest?.(".primary:not(:disabled)");
      if (m !== magnet) release();
      if (m) {
        magnet = m;
        const r = m.getBoundingClientRect();
        m.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.12}px ${(e.clientY - r.top - r.height / 2) * 0.25}px`;
      }
    };
    const click = (e) => { if (e.clientX || e.clientY) spark(e.clientX, e.clientY); };
    document.addEventListener("pointermove", move);
    document.addEventListener("click", click);

    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("click", click);
      intro?.pause();
      restore();
      release();
      resize.disconnect();
      ctx.revert();
      bar.remove();
      lenis.destroy();
      lenis = null;
    };
  }, [still]);
}

/* React Bits-style SplitText. Use for English only: splitting letters breaks Bengali shaping. */
export function SplitText({ text, still }) {
  const ref = useRef(null);
  useEffect(() => {
    if (still || reduced()) return;
    const a = animate(ref.current.children, { opacity: [0, 1], translateY: ["0.8em", "0em"], delay: stagger(60, { start: 250 }), duration: 700, ease: "outExpo" });
    return () => { a.revert(); };
  }, [text, still]);
  return (
    <span ref={ref} aria-label={text}>
      {[...text].map((c, i) => <span className="fx-char" aria-hidden="true" key={i}>{c}</span>)}
    </span>
  );
}

/* React Bits-style DecryptedText */
export function DecryptedText({ text }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.textContent = text;
    if (reduced()) return;
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const p = { n: 0 };
    const a = animate(p, {
      n: text.length, duration: 1100, ease: "linear",
      onUpdate: () => { el.textContent = [...text].map((c, i) => (i < p.n || c === "-" ? c : chars[(Math.random() * chars.length) | 0])).join(""); },
      onComplete: () => { el.textContent = text; },
    });
    return () => { a.pause(); el.textContent = text; };
  }, [text]);
  return <code ref={ref}>{text}</code>;
}
