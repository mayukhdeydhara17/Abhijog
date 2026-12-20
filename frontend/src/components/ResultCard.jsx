import { useState } from "react";

export default function ResultCard({ data }) {
  const [lang, setLang] = useState("bn");
  const [copied, setCopied] = useState(false);
  const { department: d } = data;
  const letter = lang === "bn" ? data.complaint_bn : data.complaint_en;

  async function copy() {
    try {
      await navigator.clipboard.writeText(letter);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked: user can select the text manually */ }
  }

  const enc = encodeURIComponent(letter);
  const subject = encodeURIComponent(data.issue_summary || "Civic complaint");

  return (
    <section className="result" aria-live="polite">
      <div className="plate">
        <p className="plate-label">Send this to</p>
        <p className="plate-name">{d.authority}</p>
        <p className="plate-contact">{d.contact}</p>
        {d.notes && <p className="plate-note">{d.notes}</p>}
      </div>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={lang === "bn"} onClick={() => setLang("bn")}>বাংলা</button>
        <button role="tab" aria-selected={lang === "en"} onClick={() => setLang("en")}>English</button>
      </div>

      <pre className="letter" lang={lang}>{letter}</pre>

      <div className="row">
        <button onClick={copy}>{copied ? "Copied" : "Copy letter"}</button>
        <a className="btn ghost" href={`https://wa.me/?text=${enc}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>
        <a className="btn ghost" href={`mailto:?subject=${subject}&body=${enc}`}>Send by email</a>
      </div>

      {data.tips?.length > 0 && (
        <ul className="tips">
          {data.tips.map((t) => <li key={t}>{t}</li>)}
        </ul>
      )}
    </section>
  );
}
