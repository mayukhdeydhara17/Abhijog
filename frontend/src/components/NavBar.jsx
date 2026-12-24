import { useState } from "react";

const LINKS = [["home", "New complaint"], ["track", "Track"], ["how", "How it works"], ["departments", "Departments"], ["faq", "Questions"]];

export default function NavBar({ view, onGo, still, onToggleMotion }) {
  const [open, setOpen] = useState(false);
  const go = (id) => { setOpen(false); onGo(id); };
  return (
    <header className="nav" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button className="brand" onClick={() => go("home")}><span lang="bn">অভিযোগ</span> Abhijog</button>
      <button className="ghost burger" aria-expanded={open} aria-controls="navlinks" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Menu"}
      </button>
      <nav id="navlinks" className={open ? "open" : ""} aria-label="Main">
        {LINKS.map(([id, label]) => (
          <button key={id} aria-current={view === id ? "page" : undefined} onClick={() => go(id)}>{label}</button>
        ))}
        <button aria-pressed={!still} onClick={onToggleMotion}>{still ? "Animation off" : "Animation on"}</button>
      </nav>
    </header>
  );
}
