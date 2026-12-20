import { useEffect, useState } from "react";
import { getComplaint, getMine, keyFor, trackBatch, trackPublic, updateStatus } from "../api.js";
import SendPanel from "./SendPanel.jsx";

export const STATUS = {
  drafted: "Drafted, not sent",
  sending: "Sending…",
  sent: "Sent",
  acknowledged: "Acknowledged",
  resolved: "Resolved",
  send_failed: "Send failed",
};
const STEPS = ["drafted", "sent", "acknowledged", "resolved"];
const fmt = (iso) => (iso ? new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "");

function Timeline({ events }) {
  return (
    <ol className="timeline">
      {events.map((e, i) => (
        <li key={i} className={e.kind}>
          <strong>{STATUS[e.kind] || e.kind}</strong> <time>{fmt(e.created_at)}</time>
          {e.note && <p>{e.note}</p>}
        </li>
      ))}
    </ol>
  );
}

function Progress({ status }) {
  const at = Math.max(0, STEPS.indexOf(status === "sending" ? "sent" : status));
  return (
    <ol className="steps" aria-label="Progress">
      {STEPS.map((s, i) => (
        <li key={s} className={i <= at ? "on" : ""} aria-current={i === at ? "step" : undefined}>{STATUS[s].split(",")[0]}</li>
      ))}
    </ol>
  );
}

function Record({ tid, onBack, onChanged }) {
  const [c, setC] = useState(null);
  const [owner, setOwner] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState("en");

  useEffect(() => {
    let dead = false;
    const asPublic = () =>
      trackPublic(tid).then((d) => { if (!dead) { setC(d); setOwner(false); } }).catch((e) => { if (!dead) setError(e.message); });
    if (keyFor(tid)) {
      getComplaint(tid).then((d) => { if (!dead) { setC(d); setOwner(true); } }).catch(asPublic);
    } else {
      asPublic();
    }
    return () => { dead = true; };
  }, [tid]);

  function apply(next) {
    setC(next);
    onChanged();
  }
  async function move(status) {
    setBusy(true);
    setError("");
    try {
      apply(await updateStatus(tid, status, note));
      setNote("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (error && !c) return (<><button className="ghost" onClick={onBack}>← Back</button><p className="status error" role="alert">{error}</p></>);
  if (!c) return <p className="status">Loading…</p>;

  return (
    <section className="detail">
      <button className="ghost" onClick={onBack}>← Back</button>
      <h2>{c.summary || c.department_name}</h2>
      <p className="meta">
        <span className={`badge ${c.status}`}>{STATUS[c.status] || c.status}</span>
        <code>{c.tracking_id}</code> · {c.department_name}
      </p>
      <Progress status={c.status} />
      <Timeline events={c.events} />

      {!owner && (
        <p className="hint">
          This is the public record. Only the device that drafted the complaint can send it or update its progress.
        </p>
      )}

      {owner && c.status === "drafted" && (
        <SendPanel trackingId={c.tracking_id} canSend={c.can_send} sendTo={c.send_to} authority={c.department_name} onSent={apply} />
      )}

      {owner && (c.status === "sent" || c.status === "acknowledged") && (
        <div className="sendbox">
          <p className="label">Update progress</p>
          <p className="hint">Department replies arrive in your own inbox. Mark progress here when you hear back.</p>
          <input className="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Optional private note, e.g. “Officer called, visiting Monday”" aria-label="Note" />
          <div className="row">
            {c.status === "sent" && <button className="ghost" disabled={busy} onClick={() => move("acknowledged")}>Mark acknowledged</button>}
            <button className="primary" disabled={busy} onClick={() => move("resolved")}>Mark resolved</button>
          </div>
        </div>
      )}
      {error && <p className="status error" role="alert">{error}</p>}

      {owner && (
        <>
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={lang === "en"} onClick={() => setLang("en")}>English</button>
            <button role="tab" aria-selected={lang === "bn"} onClick={() => setLang("bn")}>বাংলা</button>
          </div>
          <pre className="letter plain" lang={lang}>{lang === "en" ? c.complaint_en : c.complaint_bn}</pre>
        </>
      )}
    </section>
  );
}

export default function TrackPage({ initialId, onNew }) {
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(initialId || "");
  const [mine] = useState(getMine);
  const [live, setLive] = useState({});
  const [error, setError] = useState("");

  function loadLive() {
    const ids = mine.map((m) => m.tracking_id);
    if (!ids.length) return;
    trackBatch(ids)
      .then((list) => setLive(Object.fromEntries(list.map((x) => [x.tracking_id, x]))))
      .catch((e) => setError(e.message));
  }
  useEffect(loadLive, []); // eslint-disable-line react-hooks/exhaustive-deps

  function search(e) {
    e.preventDefault();
    const id = query.trim().toUpperCase();
    if (id) setOpenId(id);
  }

  if (openId) return <Record tid={openId} onBack={() => setOpenId("")} onChanged={loadLive} />;

  return (
    <section className="mine">
      <h2>Track a complaint</h2>
      <form className="tracksearch" onSubmit={search}>
        <label className="sr" htmlFor="tid">Tracking ID</label>
        <input id="tid" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Enter tracking ID, e.g. ABH-7K2M9Q" autoCapitalize="characters" autoComplete="off" spellCheck={false} />
        <button className="primary" type="submit">Track</button>
      </form>

      <p className="label">Complaints from this device</p>
      {error && <p className="status error" role="alert">{error}</p>}
      {mine.length === 0 && (
        <p className="status">
          Nothing yet. Every complaint you draft gets a tracking ID and shows up here.{" "}
          <button className="ghost" onClick={onNew}>Write one</button>
        </p>
      )}
      <ul className="clist">
        {mine.map((m) => {
          const l = live[m.tracking_id];
          return (
            <li key={m.tracking_id}>
              <button className="citem" onClick={() => setOpenId(m.tracking_id)}>
                <span className="ctitle">{l?.summary || m.summary || m.department_name}</span>
                <span className="cmeta">{m.department_name} · <code>{m.tracking_id}</code> · {fmt(l?.sent_at || m.created_at)}</span>
                {l && <span className={`badge ${l.status}`}>{STATUS[l.status] || l.status}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
