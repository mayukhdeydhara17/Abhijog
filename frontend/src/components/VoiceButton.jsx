import { useRef, useState } from "react";

const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);

export default function VoiceButton({ onText }) {
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);

  if (!SR) return null; // hide on browsers without voice support

  function toggle() {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new SR();
    rec.lang = "bn-IN";
    rec.interimResults = false;
    rec.onresult = (e) => onText(e.results[0][0].transcript);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  return (
    <button type="button" className={"ghost" + (listening ? " live" : "")} onClick={toggle} aria-pressed={listening}>
      {listening ? "Listening… tap to stop" : "Speak in Bengali"}
    </button>
  );
}
