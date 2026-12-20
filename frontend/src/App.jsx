import { useEffect, useRef, useState } from "react";
import { draftComplaint } from "./api.js";
import ComplaintInput from "./components/ComplaintInput.jsx";
import ResultCard from "./components/ResultCard.jsx";
import SkylineScene from "./components/SkylineScene.jsx";
import Stages from "./components/Stages.jsx";
import { burst, setMode } from "./fx.js";

const HKEY = "abhijog.history";
const MKEY = "abhijog.particles";

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HKEY) || "[]"); } catch { return []; }
}

export default function App() {
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState(loadHistory);
  const [still, setStill] = useState(() => {
    try { return localStorage.getItem(MKEY) === "off"; } catch { return false; }
  });
  const resultRef = useRef(null);

  useEffect(() => {
    if (!result) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resultRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [result]);

  function toggleMotion() {
    const next = !still;
    setStill(next);
    try { localStorage.setItem(MKEY, next ? "off" : "on"); } catch { /* ignore */ }
  }

  async function onSubmit(text) {
    setLoading(true);
    setError("");
    setResult(null);
    setStage(0);
    setMode("loading");
    const timers = [setTimeout(() => setStage(1), 1400), setTimeout(() => setStage(2), 3200)];
    try {
      const data = await draftComplaint(text);
      setResult(data);
      burst();
      const item = { id: Date.now(), summary: data.issue_summary || text.slice(0, 60), data };
      const next = [item, ...history].slice(0, 5);
      setHistory(next);
      try { localStorage.setItem(HKEY, JSON.stringify(next)); } catch { /* ignore */ }
    } catch (e) {
      setError(e.message);
    } finally {
      timers.forEach(clearTimeout);
      setLoading(false);
      setMode("idle");
    }
  }

  function tilt(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.setProperty("--ry", `${x * 16}deg`);
    e.currentTarget.style.setProperty("--rx", `${-y * 12}deg`);
  }

  return (
    <>
      <SkylineScene still={still} />
      <button className="ghost motion" aria-pressed={!still} onClick={toggleMotion}>
        {still ? "Animation off" : "Animation on"}
      </button>

      <main className="page">
        <header className="masthead" onPointerMove={tilt}>
          <h1 lang="bn">অভিযোগ</h1>
          <p className="name">Abhijog</p>
          <p className="lede">
            Tell us the problem in one sentence. We find the right Kolkata authority and write the complaint for you.
          </p>
        </header>

        <ComplaintInput onSubmit={onSubmit} loading={loading} />

        {loading && <Stages stage={stage} />}
        {error && <p className="status error" role="alert">{error}</p>}
        <div ref={resultRef} className="result-anchor">
          {result && <ResultCard data={result} onReset={() => { setResult(null); window.scrollTo({ top: 0 }); }} />}
        </div>

        {history.length > 0 && !loading && (
          <section className="recent">
            <p className="label">Recent complaints</p>
            <ul>
              {history.map((h) => (
                <li key={h.id}>
                  <button className="chip" onClick={() => { setResult(h.data); burst(); }}>{h.summary}</button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="foot">
          Drafts are suggestions. Read the letter and check the contact details before sending.
        </footer>
      </main>
    </>
  );
}
