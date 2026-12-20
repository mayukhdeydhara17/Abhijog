const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const MINE = "abhijog.mine";       // complaints drafted on this device, with their private keys
const CONTACT = "abhijog.contact"; // name + email to prefill the send form

function read(k, fallback) {
  try { return JSON.parse(localStorage.getItem(k) || "null") ?? fallback; } catch { return fallback; }
}
function write(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked: tracking by ID still works */ }
}

export const getMine = () => read(MINE, []);
export function rememberComplaint(c) {
  const rest = getMine().filter((x) => x.tracking_id !== c.tracking_id);
  write(MINE, [c, ...rest].slice(0, 50));
}
export const keyFor = (tid) => getMine().find((x) => x.tracking_id === tid)?.manage_key || "";
export const getContact = () => read(CONTACT, { name: "", email: "" });
export const saveContact = (c) => write(CONTACT, c);

async function request(path, { method = "GET", body, key } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (key) headers["X-Manage-Key"] = key;
  let res;
  try {
    res = await fetch(`${API}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error("Cannot reach the server. Check your internet and try again.");
  }
  if (!res.ok) {
    let msg = "Something went wrong. Please try again.";
    try {
      const b = await res.json();
      if (typeof b.detail === "string") msg = b.detail;
    } catch { /* keep default message */ }
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export const draftComplaint = (text) => request("/draft", { method: "POST", body: { text } });
export const trackPublic = (tid) => request(`/track/${encodeURIComponent(tid)}`);
export const trackBatch = (ids) => request("/track/batch", { method: "POST", body: { ids } });
export const getComplaint = (tid) => request(`/complaints/${tid}`, { key: keyFor(tid) });
export const sendComplaint = (tid, payload) => request(`/complaints/${tid}/send`, { method: "POST", body: payload, key: keyFor(tid) });
export const updateStatus = (tid, status, note = "") =>
  request(`/complaints/${tid}/status`, { method: "POST", body: { status, note }, key: keyFor(tid) });
