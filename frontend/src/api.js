const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export async function draftComplaint(text) {
  let res;
  try {
    res = await fetch(`${API}/draft`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
  } catch {
    throw new Error("Cannot reach the server. Check your internet and try again.");
  }
  if (!res.ok) {
    let msg = "Something went wrong. Please try again.";
    try {
      const body = await res.json();
      if (typeof body.detail === "string") msg = body.detail;
    } catch { /* keep default message */ }
    throw new Error(msg);
  }
  return res.json();
}
