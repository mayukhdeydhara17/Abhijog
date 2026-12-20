import { useState } from "react";
import { getContact, saveContact, sendComplaint } from "../api.js";

const LANGS = [
  ["both", "Both (English + বাংলা)"],
  ["en", "English only"],
  ["bn", "বাংলা only"],
];

export default function SendPanel({ trackingId, canSend, sendTo, authority, onSent }) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState("both");
  const [name, setName] = useState(() => getContact().name);
  const [email, setEmail] = useState(() => getContact().email);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!canSend) {
    return (
      <p className="status">
        Automatic sending isn't available for this department yet, because no verified email address is set.
        Copy the letter or use “Send by email” below.
      </p>
    );
  }
  if (!open) {
    return <button className="primary" onClick={() => setOpen(true)}>Send to department</button>;
  }

  async function confirm(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await sendComplaint(trackingId, { lang, name: name.trim(), email: email.trim() });
      saveContact({ name: name.trim(), email: email.trim() });
      onSent(res);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="sendbox" onSubmit={confirm} aria-label="Confirm sending">
      <p className="label">Confirm before sending</p>
      <p className="sendline"><span>To</span> {authority} <em>({sendTo})</em></p>
      <label className="field">
        <span>Your name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="name" disabled={busy} />
      </label>
      <label className="field">
        <span>Your email (the department replies here)</span>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={120} autoComplete="email" disabled={busy} />
      </label>
      <fieldset disabled={busy}>
        <legend className="label">Language</legend>
        {LANGS.map(([v, t]) => (
          <label key={v} className="radio">
            <input type="radio" name={`lang-${trackingId}`} checked={lang === v} onChange={() => setLang(v)} /> {t}
          </label>
        ))}
      </fieldset>
      <p className="hint">Read the letter above first. Your name and email are included in the email. It can't be unsent.</p>
      <div className="row">
        <button className="primary" type="submit" disabled={busy}>{busy ? "Sending…" : "Confirm & send"}</button>
        <button className="ghost" type="button" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {error && <p className="status error" role="alert">{error}</p>}
    </form>
  );
}
