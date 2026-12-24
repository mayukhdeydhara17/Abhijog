import { useRef, useState } from "react";
import VoiceButton from "./VoiceButton.jsx";
import { pulse } from "../fx.js";

const ISSUES = [
  { id: "streetlight", bn: "স্ট্রিটলাইট", en: "Streetlight",
    starter: { bn: "আমাদের এলাকায় স্ট্রিটলাইট জ্বলছে না। জায়গা: ", en: "The streetlight in our area is not working. Location: " } },
  { id: "garbage", bn: "আবর্জনা", en: "Garbage",
    starter: { bn: "আমাদের এলাকায় আবর্জনা জমে আছে, অনেকদিন পরিষ্কার হয়নি। জায়গা: ", en: "Garbage has piled up in our area and has not been cleared for days. Location: " } },
  { id: "waterlogging", bn: "জল জমা", en: "Waterlogging",
    starter: { bn: "রাস্তায় জল জমে আছে, নিকাশি ঠিকমতো কাজ করছে না। জায়গা: ", en: "Water is logged on the road and the drain is not working properly. Location: " } },
  { id: "road", bn: "রাস্তার গর্ত", en: "Pothole",
    starter: { bn: "রাস্তায় বড় গর্ত হয়ে আছে, দুর্ঘটনার ঝুঁকি আছে। জায়গা: ", en: "There is a large pothole on the road and it is a risk for accidents. Location: " } },
  { id: "water", bn: "পানীয় জল", en: "Water supply",
    starter: { bn: "কলে জল আসছে না বা নোংরা জল আসছে। জায়গা: ", en: "No water, or dirty water, is coming from the tap. Location: " } },
  { id: "power", bn: "বিদ্যুৎ", en: "Power cut",
    starter: { bn: "আমাদের এলাকায় বারবার বিদ্যুৎ চলে যাচ্ছে। জায়গা: ", en: "The power keeps going out in our area. Location: " } },
];

const EXAMPLES = [
  "আমাদের পাড়ায় ৩ দিন ধরে স্ট্রিটলাইট জ্বলছে না, বেহালা চৌরাস্তা",
  "Behala te rasta e jol joma, 2 din dhore bondho",
  "Garbage has not been collected near Salt Lake Sector V for a week",
];

function hint(len) {
  if (len < 20) return "Say what is wrong.";
  if (len < 70) return "Add the place and how long it has been happening.";
  return "That is enough detail.";
}

export default function ComplaintInput({ onSubmit, loading, initialText = "" }) {
  const [text, setText] = useState(initialText);
  const [issue, setIssue] = useState(null);
  const [lang, setLang] = useState("en"); // language of the starter sentence
  const areaRef = useRef(null);
  const ready = text.trim().length >= 3 && !loading;
  const progress = Math.min(100, Math.round((text.trim().length / 100) * 100));

  function change(v) {
    setText(v);
    pulse();
  }

  function pick(item) {
    const t = text.trim();
    const mine = item.starter[lang].trim();
    const isStarter = ISSUES.some((i) => ["bn", "en"].some((l) => t === i.starter[l].trim()));
    setIssue(item.id);
    pulse();
    if (!t || isStarter) setText(item.starter[lang]);
    else if (!t.includes(mine)) setText(t + "\n" + item.starter[lang]);
    requestAnimationFrame(() => {
      const el = areaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  }

  // Switching language also swaps a starter sentence already in the box,
  // keeping whatever the person typed after it (the location).
  function switchLang(next) {
    if (next === lang) return;
    const prev = lang;
    setLang(next);
    for (const i of ISSUES) {
      const old = i.starter[prev];
      if (text.startsWith(old)) {
        setText(i.starter[next] + text.slice(old.length));
        break;
      }
    }
  }

  function send() {
    if (ready) onSubmit(text.trim());
  }

  return (
    <form className="input" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <div className="label-row">
        <p className="label" id="issue-label">What kind of problem is it?</p>
        <div className="langswitch" role="group" aria-label="Language of the starter sentence">
          <button type="button" aria-pressed={lang === "en"} onClick={() => switchLang("en")}>English</button>
          <button type="button" aria-pressed={lang === "bn"} onClick={() => switchLang("bn")} lang="bn">বাংলা</button>
        </div>
      </div>
      <div className="tiles" role="group" aria-labelledby="issue-label">
        {ISSUES.map((i) => (
          <button
            type="button"
            key={i.id}
            className="tile"
            aria-pressed={issue === i.id}
            onClick={() => pick(i)}
          >
            <span lang="bn" className="tile-bn">{i.bn}</span>
            <span className="tile-en">{i.en}</span>
          </button>
        ))}
      </div>

      <label htmlFor="problem" className="label">Describe it, and say where</label>
      <textarea
        id="problem"
        ref={areaRef}
        rows={4}
        value={text}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") send(); }}
        placeholder="Write in Bengali, Banglish or English"
      />
      <div className="meter" aria-hidden="true"><i style={{ width: progress + "%" }} /></div>
      <p className="hint">{hint(text.trim().length)}</p>

      <div className="row">
        <button type="submit" className="primary" disabled={!ready}>Write my complaint</button>
        <VoiceButton onText={(t) => change((text ? text + " " : "") + t)} />
        {text && (
          <button type="button" className="ghost" onClick={() => { setText(""); setIssue(null); areaRef.current?.focus(); }}>
            Clear
          </button>
        )}
      </div>

      <div className="examples">
        <span>Try an example:</span>
        {EXAMPLES.map((ex) => (
          <button type="button" key={ex} className="chip" onClick={() => { change(ex); setIssue(null); }}>{ex}</button>
        ))}
      </div>
    </form>
  );
}
