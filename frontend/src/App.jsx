import { useState } from "react";
import { draftComplaint } from "./api.js";
import ComplaintInput from "./components/ComplaintInput.jsx";
import ResultCard from "./components/ResultCard.jsx";

export default function App() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  async function onSubmit(text) {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      setResult(await draftComplaint(text));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page">
      <header className="masthead">
        <h1 lang="bn">অভিযোগ</h1>
        <p className="name">Abhijog</p>
        <p className="lede">
          Tell us the problem in one sentence. We find the right Kolkata authority and write the complaint for you.
        </p>
      </header>

      <ComplaintInput onSubmit={onSubmit} loading={loading} />

      {loading && <p className="status" role="status">Finding the right department and writing your complaint…</p>}
      {error && <p className="status error" role="alert">{error}</p>}
      {result && <ResultCard data={result} />}

      <footer className="foot">
        Drafts are suggestions. Read the letter and check the contact details before sending.
      </footer>
    </main>
  );
}
