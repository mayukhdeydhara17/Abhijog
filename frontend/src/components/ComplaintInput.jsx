import { useState } from "react";
import VoiceButton from "./VoiceButton.jsx";

const EXAMPLES = [
  "আমাদের পাড়ায় ৩ দিন ধরে স্ট্রিটলাইট জ্বলছে না, বেহালা চৌরাস্তা",
  "Behala te rasta e jol joma, 2 din dhore bondho",
  "Garbage has not been collected near Salt Lake Sector V for a week",
];

export default function ComplaintInput({ onSubmit, loading }) {
  const [text, setText] = useState("");
  const ready = text.trim().length >= 3 && !loading;

  return (
    <form
      className="input"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSubmit(text.trim());
      }}
    >
      <label htmlFor="problem">What is the problem, and where?</label>
      <textarea
        id="problem"
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Write in Bengali, Banglish or English"
      />
      <div className="row">
        <button type="submit" disabled={!ready}>Write my complaint</button>
        <VoiceButton onText={(t) => setText((prev) => (prev ? prev + " " : "") + t)} />
      </div>
      <div className="examples">
        <span>Try an example:</span>
        {EXAMPLES.map((ex) => (
          <button type="button" key={ex} className="chip" onClick={() => setText(ex)}>{ex}</button>
        ))}
      </div>
    </form>
  );
}
