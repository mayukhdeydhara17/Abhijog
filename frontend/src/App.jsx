import { useEffect, useRef, useState } from "react";
import { draftComplaint, rememberComplaint } from "./api.js";
import ComplaintInput from "./components/ComplaintInput.jsx";
import ResultCard from "./components/ResultCard.jsx";
import SkylineScene from "./components/SkylineScene.jsx";
import GarbageScene from "./components/GarbageScene.jsx";
import Stages from "./components/Stages.jsx";
import TrackPage from "./components/TrackPage.jsx";
import { Departments, HowItWorks, Dashboard } from "./components/Pages.jsx";
import { burst, setMode } from "./fx.js";
import { motion, AnimatePresence, MotionConfig } from "motion/react";
import { useMotion, scrollToEl, SplitText } from "./anim/anim.jsx";

const slide = {
  initial: { opacity: 0, y: 28 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -16 },
  transition: { duration: 0.3 },
};

const MKEY = "abhijog.particles";

export default function App() {
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [view, setView] = useState("home");
  const [trackId, setTrackId] = useState("");
  const [still, setStill] = useState(() => {
    try { return localStorage.getItem(MKEY) === "off"; } catch { return false; }
  });
  const [starter, setStarter] = useState("");
  const resultRef = useRef(null);

  useMotion(still);

  useEffect(() => {
    if (result) scrollToEl(resultRef.current, still);
  }, [result]);

  function toggleMotion() {
    const next = !still;
    setStill(next);
    try { localStorage.setItem(MKEY, next ? "off" : "on"); } catch { /* ignore */ }
  }

  function openTrack(id = "") {
    setTrackId(id);
    setView("track");
    window.scrollTo({ top: 0 });
  }

  function go(next, text = "") {
    setStarter(text);
    setView(next);
    window.scrollTo({ top: 0 });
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
      // keep the private key on this device so it can send and update this complaint later
      rememberComplaint({
        tracking_id: data.tracking_id,
        manage_key: data.manage_key,
        summary: data.issue_summary || text.slice(0, 60),
        department_name: data.department.authority,
        created_at: new Date().toISOString(),
      });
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
    <MotionConfig reducedMotion={still ? "always" : "user"}>
      <SkylineScene still={still} />
      <GarbageScene still={still} />
      <button className="ghost motion" aria-pressed={!still} onClick={toggleMotion}>
        {still ? "Animation off" : "Animation on"}
      </button>

      <main className="page">
        <header className="masthead" onPointerMove={tilt}>
          <h1 lang="bn">অভিযোগ</h1>
          <p className="name"><SplitText text="Abhijog" still={still} /></p>
          <p className="lede">
            Tell us the problem in one sentence. We find the right Kolkata authority and write the complaint for you.
          </p>
        </header>

        <nav className="topnav" aria-label="Pages">
          <button className="ghost" aria-pressed={view === "home"} onClick={() => go("home")}>New complaint</button>
          <button className="ghost" aria-pressed={view === "track"} onClick={() => openTrack("")}>Track a complaint</button>
          {[["departments", "Departments"], ["how", "How it works"], ["dashboard", "My dashboard"]].map(([id, label]) => (
            <button key={id} className="ghost" aria-pressed={view === id} onClick={() => go(id)}>{label}</button>
          ))}
        </nav>

        <AnimatePresence mode="wait">
        {view === "departments" ? (
          <motion.div key="departments" {...slide}><Departments onStart={(text) => go("home", text)} /></motion.div>
        ) : view === "how" ? (
          <motion.div key="how" {...slide}><HowItWorks /></motion.div>
        ) : view === "dashboard" ? (
          <motion.div key="dashboard" {...slide}><Dashboard onOpen={openTrack} onNew={() => go("home")} /></motion.div>
        ) : view === "track" ? (
          <motion.div key="track" {...slide}>
          <TrackPage key={trackId} initialId={trackId} onNew={() => setView("home")} />
          </motion.div>
        ) : (
          <motion.div key="home" {...slide}>
            <ComplaintInput initialText={starter} onSubmit={onSubmit} loading={loading} />

            {loading && <motion.div {...slide}><Stages stage={stage} /></motion.div>}
            {error && (
              <motion.div key={error} animate={{ x: [0, -10, 10, -6, 6, 0] }}>
                <p className="status error" role="alert">{error}</p>
              </motion.div>
            )}
            <div ref={resultRef} className="result-anchor">
              {result && (
                <motion.div key={result.tracking_id} {...slide}>
                <ResultCard
                  key={result.tracking_id}
                  data={result}
                  onOpenTrack={openTrack}
                  onReset={() => { setResult(null); window.scrollTo({ top: 0 }); }}
                />
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
        </AnimatePresence>

        <footer className="foot">
          Drafts are suggestions. Read the letter and check the contact details before sending.
        </footer>
      </main>
    </MotionConfig>
  );
}
