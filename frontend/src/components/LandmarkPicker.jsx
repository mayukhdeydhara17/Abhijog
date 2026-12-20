import { useEffect, useState } from "react";
import { fx, pickShape } from "../fx.js";
import { NAMES } from "../landmarks.js";

export default function LandmarkPicker() {
  const [cur, setCur] = useState(fx.shape);

  useEffect(() => {
    const on = (e) => setCur(e.detail);
    window.addEventListener("abhijog:shape", on);
    return () => window.removeEventListener("abhijog:shape", on);
  }, []);

  return (
    <div className="landmarks" role="group" aria-label="Kolkata landmark shown in the background">
      {NAMES.map((n, i) => (
        <button key={n.en} className="ghost" aria-pressed={cur === i} onClick={() => pickShape(i)}>
          <span lang="bn" className="lm-bn">{n.bn}</span>
          <span className="lm-en">{n.en}</span>
        </button>
      ))}
    </div>
  );
}
