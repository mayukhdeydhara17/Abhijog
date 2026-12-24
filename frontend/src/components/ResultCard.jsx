import { useState } from "react";
import { DecryptedText } from "../anim/anim.jsx";
import SendPanel from "./SendPanel.jsx";

export default function ResultCard({ data, onReset, onOpenTrack }) {
  const [lang, setLang] = useState("bn");
  const [copied, setCopied] = useState(false);
  const [idCopied, setIdCopied] = useState(false);
  const [done, setDone] = useState({});
  const [sent, setSent] = useState(null);
  const { department: d } = data;
  const letter = lang === "bn" ? data.complaint_bn : data.complaint_en;

  async function copy() {
    try {
      await navigator.clipboard.writeText(letter);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked: user can select the text manually */ }
  }
  async function copyId() {
    try {
      await navigator.clipboard.writeText(data.tracking_id);
      setIdCopied(true);
      setTimeout(() => setIdCopied(false), 1800);
    } catch { /* clipboard blocked */ }
  }

  function download() {
    const blob = new Blob(["\ufeff" + letter], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `abhijog-complaint-${lang}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function tilt(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.setProperty("--ry", `${x * 8}deg`);
    e.currentTarget.style.setProperty("--rx", `${-y * 8}deg`);
  }
  function untilt(e) {
    e.currentTarget.style.setProperty("--ry", "0deg");
    e.currentTarget.style.setProperty("--rx", "0deg");
  }

  const enc = encodeURIComponent(letter);
  const subject = encodeURIComponent(data.issue_summary || "Civic complaint");

  return (
    <section className="result" aria-live="polite">
      <div className="plate-scene">
        <div className="plate" onPointerMove={tilt} onPointerLeave={untilt}>
          <p className="plate-label">Send this to</p>
          <p className="plate-name">{d.authority}</p>
          <p className="plate-contact">{d.contact}</p>
          {d.notes && <p className="plate-note">{d.notes}</p>}
        </div>
      </div>

      {data.tracking_id && (
        <div className="tidbox">
          <div>
            <p className="plate-label">Your tracking ID</p>
            <p className="tid"><DecryptedText text={data.tracking_id} /></p>
            <p className="hint">Saved on this device. Keep the ID to check progress from anywhere.</p>
          </div>
          <div className="row">
            <button className="ghost" onClick={copyId}>{idCopied ? "Copied" : "Copy ID"}</button>
            <button className="ghost" onClick={() => onOpenTrack(data.tracking_id)}>Track</button>
          </div>
        </div>
      )}

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={lang === "bn"} onClick={() => setLang("bn")}>বাংলা</button>
        <button role="tab" aria-selected={lang === "en"} onClick={() => setLang("en")}>English</button>
      </div>

      <div className="flip-scene">
        <div className="flip" data-side={lang}>
          <pre className="face letter" lang="bn" aria-hidden={lang !== "bn"}>{data.complaint_bn}</pre>
          <pre className="face back letter" lang="en" aria-hidden={lang !== "en"}>{data.complaint_en}</pre>
        </div>
      </div>

      <div className="sendzone">
        {sent ? (
          <div className="status sentok" role="status">
            <p><strong>Sent.</strong> Complaint <code>{sent.tracking_id}</code> was emailed to {d.authority}. Replies will reach the email you entered.</p>
            <button className="ghost" onClick={() => onOpenTrack(sent.tracking_id)}>See progress</button>
          </div>
        ) : (
          <SendPanel trackingId={data.tracking_id} canSend={data.can_send} sendTo={data.send_to} authority={d.authority} onSent={setSent} />
        )}
      </div>

      <div className="row">
        <button className="primary" onClick={copy}>{copied ? "Copied" : "Copy letter"}</button>
        <button className="ghost" onClick={download}>Download .txt</button>
        <a className="btn ghost" href={`https://wa.me/?text=${enc}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>
        <a className="btn ghost" href={`mailto:?subject=${subject}&body=${enc}`}>Send by email</a>
      </div>

      {data.tips?.length > 0 && (
        <div className="tips">
          <p className="label">Before you send</p>
          <ul>
            {data.tips.map((t) => (
              <li key={t}>
                <label className={done[t] ? "checked" : ""}>
                  <input
                    type="checkbox"
                    checked={!!done[t]}
                    onChange={(e) => setDone({ ...done, [t]: e.target.checked })}
                  />
                  <span>{t}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button className="ghost" onClick={onReset}>Write another complaint</button>
    </section>
  );
}
