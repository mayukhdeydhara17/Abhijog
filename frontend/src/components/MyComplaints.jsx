import { useEffect, useState } from "react";
import { getComplaint, listComplaints, updateStatus } from "../api.js";
import SendPanel from "./SendPanel.jsx";

export const STATUS = {
  drafted: "Drafted",
  sending: "Sending…",
  sent: "Sent",
  acknowledged: "Acknowledged",
  resolved: "Resolved",
  send_failed: "Send failed",
};
const fmt = (iso) => (iso ? new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "");

function Detail({ id, user, onBack, onChanged }) {
  const [c, setC] = useState(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState("en");

  useEffect(() => {
    getComplaint(id).then(setC).catch((e) => setError(e.message));
  }, [id]);

  function apply(next) {
    setC(next);
    onChanged();
  }
  async function move(status) {
    setBusy(true);
    setError("");
    try {
      apply(await updateStatus(id, status, note));
      setNote("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (error && !c) return <p className="status error" role="alert">{error}</p>;
  if (!c) return <p className="status">Loading…</p>;

  return (
    <section className="detail">
      <button className="ghost" onClick={onBack}>← All complaints</button>
      <h2>{c.summary || c.department_name}</h2>
      <p className="meta">
        <span className={`badge ${c.status}`}>{STATUS[c.status] || c.status}</span>
        <code>{c.tracking_id}</code> · {c.department_name}
      </p>

      <ol className="timeline">
        {c.events.map((e, i) => (
          <li key={i} className={e.kind}>
            <strong>{STATUS[e.kind] || e.kind}</strong> <time>{fmt(e.created_at)}</time>
            {e.note && <p>{e.note}</p>}
          </li>
        ))}
      </ol>

      {c.status === "drafted" && (
        <SendPanel id={c.id} canSend={c.can_send} sendTo={c.send_to} authority={c.department_name} userEmail={user.email} onSent={apply} />
      )}

      {(c.status === "sent" || c.status === "acknowledged") && (
        <div className="sendbox">
          <p className="label">Update progress</p>
          <p className="hint">Replies from the department land in your own inbox. Mark progress here when you hear back.</p>
          <input className="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Optional note, e.g. “Officer called, visiting Monday”" aria-label="Note" />
          <div className="row">
            {c.status === "sent" && <button className="ghost" disabled={busy} onClick={() => move("acknowledged")}>Mark acknowledged</button>}
            <button className="primary" disabled={busy} onClick={() => move("resolved")}>Mark resolved</button>
          </div>
        </div>
      )}
      {error && <p className="status error" role="alert">{error}</p>}

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={lang === "en"} onClick={() => setLang("en")}>English</button>
        <button role="tab" aria-selected={lang === "bn"} onClick={() => setLang("bn")}>বাংলা</button>
      </div>
      <pre className="letter plain" lang={lang}>{lang === "en" ? c.complaint_en : c.complaint_bn}</pre>
    </section>
  );
}

export default function MyComplaints({ user, onNew }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);

  function load() {
    listComplaints().then(setItems).catch((e) => setError(e.message));
  }
  useEffect(load, []);

  if (openId) return <Detail id={openId} user={user} onBack={() => setOpenId(null)} onChanged={load} />;

  return (
    <section className="mine">
      <h2>My complaints</h2>
      {error && <p className="status error" role="alert">{error}</p>}
      {items === null && !error && <p className="status">Loading…</p>}
      {items?.length === 0 && (
        <p className="status">
          Nothing here yet. Complaints you draft while signed in are saved here so you can send and track them.{" "}
          <button className="ghost" onClick={onNew}>Write one</button>
        </p>
      )}
      <ul className="clist">
        {items?.map((c) => (
          <li key={c.id}>
            <button className="citem" onClick={() => setOpenId(c.id)}>
              <span className="ctitle">{c.summary || c.department_name}</span>
              <span className="cmeta">{c.department_name} · <code>{c.tracking_id}</code> · {fmt(c.sent_at || c.created_at)}</span>
              <span className={`badge ${c.status}`}>{STATUS[c.status] || c.status}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
