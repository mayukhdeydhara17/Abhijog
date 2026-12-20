import { useEffect, useRef, useState } from "react";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
let scriptPromise = null;

function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.defer = true;
      s.onload = resolve;
      s.onerror = () => { scriptPromise = null; reject(new Error("gsi")); };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

export default function GoogleSignIn({ onCredential }) {
  const ref = useRef(null);
  const cb = useRef(onCredential);
  cb.current = onCredential;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!CLIENT_ID) return undefined;
    let dead = false;
    loadGsi()
      .then(() => {
        if (dead || !ref.current) return;
        window.google.accounts.id.initialize({ client_id: CLIENT_ID, callback: (r) => cb.current(r.credential) });
        window.google.accounts.id.renderButton(ref.current, { theme: "filled_black", size: "large", text: "signin_with", shape: "rectangular" });
      })
      .catch(() => { if (!dead) setFailed(true); });
    return () => { dead = true; };
  }, []);

  if (!CLIENT_ID) return <p className="authnote">Google sign-in is not configured. Set VITE_GOOGLE_CLIENT_ID in frontend/.env.</p>;
  if (failed) return <p className="authnote">Could not load Google sign-in. Check your connection and reload.</p>;
  return <div ref={ref} className="gbtn" />;
}
