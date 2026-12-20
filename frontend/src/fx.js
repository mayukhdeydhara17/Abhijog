// Small event bridge so any component can steer the background scene
// without re-rendering it.
const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));

export const setMode = (m) => emit("abhijog:mode", m); // "loading" | "idle"
export const pulse = () => emit("abhijog:pulse");      // typing: lamps brighten a moment
export const burst = () => emit("abhijog:done");       // result ready: lamps light up
