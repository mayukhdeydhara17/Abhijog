import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { animate } from "animejs";
import departments from "../departments.json";
import { getMine } from "../api.js";

const rise = (i) => ({ initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true }, transition: { delay: (i % 4) * 0.07 } });

export function Departments({ onStart }) {
  const [q, setQ] = useState("");
  const list = departments.filter((d) => `${d.label_en} ${d.authority}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <section>
      <h2>Who handles what</h2>
      <p>Find your problem, check what to include, then start the complaint.</p>
      <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, for example drain or police" aria-label="Search problems" />
      <div className="cards">
        {list.map((d, i) => (
          <motion.article className="card" key={d.id} {...rise(i)}>
            <h3>{d.label_en}</h3>
            <p className="who-handles">{d.authority}</p>
            <p>{d.notes}</p>
            <button className="ghost" onClick={() => onStart(`${d.label_en}. Location: `)}>Start this complaint</button>
          </motion.article>
        ))}
      </div>
      {!list.length && <p>No match. Try another word, or describe it on the New complaint page.</p>}
    </section>
  );
}

const STEPS = [
  ["Describe the problem", "Type or speak in Bengali, Banglish or English, and say where it is."],
  ["Get the department", "Abhijog matches the problem to the authority that handles it."],
  ["Read the letter", "You get a formal draft in Bengali and in English. Check every detail."],
  ["Send it", "Copy, download, share it, or email it where sending is available."],
  ["Track it", "Keep the tracking ID and update the progress when you hear back."],
];
const FAQ = [
  ["Do I need to write formally?", "No. Write the way you would tell a neighbour. The draft is formal."],
  ["Does Abhijog file the complaint for me?", "Nothing is sent until you choose to send it. You can also submit the letter yourself."],
  ["Is the department always right?", "It is a suggestion. Check it, and the contact details, before sending."],
  ["Where does my text go?", "It goes to the Abhijog server, which uses an AI model to draft the letter. Leave out anything private that the complaint does not need."],
];

export function HowItWorks() {
  const [open, setOpen] = useState(0);
  return (
    <section>
      <h2>From one sentence to a tracked complaint</h2>
      <ol className="flow">
        {STEPS.map(([t, d], i) => (
          <motion.li className="card" key={t} {...rise(i)}>
            <h3>{t}</h3>
            <p>{d}</p>
          </motion.li>
        ))}
      </ol>
      <h2>Questions</h2>
      {FAQ.map(([q, a], i) => (
        <div className="faq" key={q}>
          <button className="ghost" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>{q}</button>
          <AnimatePresence initial={false}>
            {open === i && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: "hidden" }}>
                <p>{a}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </section>
  );
}

function Count({ value }) {
  const ref = useRef(null);
  useEffect(() => {
    const p = { n: 0 };
    const a = animate(p, { n: value, duration: 900, ease: "outExpo", onUpdate: () => { ref.current.textContent = Math.round(p.n); } });
    return () => { a.pause(); };
  }, [value]);
  return <strong ref={ref}>0</strong>;
}

export function Dashboard({ onOpen, onNew }) {
  const [mine] = useState(getMine);
  const by = {};
  mine.forEach((c) => { by[c.department_name] = (by[c.department_name] || 0) + 1; });
  const week = mine.filter((c) => Date.now() - new Date(c.created_at) < 7 * 864e5).length;
  if (!mine.length) return (
    <section>
      <h2>My dashboard</h2>
      <p>No complaints drafted on this device yet.</p>
      <button className="primary" onClick={onNew}>Write your first one</button>
    </section>
  );
  return (
    <section>
      <h2>My dashboard</h2>
      <p>Built from the complaints drafted on this device.</p>
      <div className="stats">
        {[["Complaints", mine.length], ["Last 7 days", week], ["Departments", Object.keys(by).length]].map(([l, v]) => (
          <div className="card" key={l}><Count value={v} /><span>{l}</span></div>
        ))}
      </div>
      <h3>By department</h3>
      {Object.entries(by).map(([name, n]) => (
        <div className="bar" key={name}>
          <span>{name} ({n})</span>
          <motion.i initial={{ width: 0 }} animate={{ width: `${(n / mine.length) * 100}%` }} transition={{ duration: 0.8 }} />
        </div>
      ))}
      <h3>Recent</h3>
      {mine.slice(0, 6).map((c) => (
        <button className="card recent" key={c.tracking_id} onClick={() => onOpen(c.tracking_id)}>
          <span>{c.summary}</span><code>{c.tracking_id}</code>
        </button>
      ))}
    </section>
  );
}
